const fs = require('fs');
const path = require('path');

const LNK_HEADER_SIZE = 0x4C;
const FLAG_HAS_ID_LIST = 0x00000001;
const FLAG_HAS_LINK_INFO = 0x00000002;
const FLAG_HAS_NAME = 0x00000004;
const FLAG_HAS_REL_PATH = 0x00000008;
const FLAG_HAS_WORK_DIR = 0x00000010;
const FLAG_HAS_ARGS = 0x00000020;
const FLAG_HAS_ICON_LOC = 0x00000040;
const FLAG_IS_UNICODE = 0x00000080;

const BLOCK_SIG_ENV_VAR = 0xA0000001;
const BLOCK_SIG_PROP_STORE = 0xA0000009;
const PROP_STORE_MAGIC = 0x53505331; // '1SPS'
// {9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3} mixed-endian Windows GUID bytes
const FMTID_APP_USER_MODEL = Buffer.from('55284c9f799f394ba8d0e1d42de1d5f3', 'hex');

function readNullTerminatedAscii(buf, offset, maxEnd) {
  if (!buf || offset < 0 || offset >= maxEnd) return '';
  let end = offset;
  while (end < maxEnd && buf[end] !== 0) end++;
  return buf.toString('latin1', offset, end).trim();
}

function readNullTerminatedUtf16(buf, offset, maxEnd) {
  if (!buf || offset < 0 || offset + 1 >= maxEnd) return '';
  let end = offset;
  while (end + 1 < maxEnd && (buf[end] !== 0 || buf[end + 1] !== 0)) end += 2;
  return buf.toString('utf16le', offset, end).trim();
}

function expandWinEnv(raw) {
  const s = String(raw || '').trim();
  if (!s || !s.includes('%')) return s;
  return s.replace(/%([^%]+)%/g, (full, name) => {
    const val = process.env[name] ?? process.env[String(name).toUpperCase()];
    return val !== undefined ? val : full;
  });
}

function extractAumidFromPropertyStore(buf, start, end) {
  let off = start;
  while (off + 8 <= end) {
    const storageSize = buf.readUInt32LE(off);
    if (storageSize < 8 || off + storageSize > end) break;
    const version = buf.readUInt32LE(off + 4);
    if (version === PROP_STORE_MAGIC && storageSize >= 24) {
      const fmtid = buf.subarray(off + 8, off + 24);
      const isAppUserModel = fmtid.equals(FMTID_APP_USER_MODEL);
      if (isAppUserModel) {
        let pOff = off + 24;
        const sEnd = off + storageSize;
        while (pOff + 9 <= sEnd) {
          const propSize = buf.readUInt32LE(pOff);
          if (propSize < 9 || pOff + propSize > sEnd) break;
          const propId = buf.readUInt32LE(pOff + 4);
          // Serialized integer-name property: ValueSize(4), Id(4), Reserved(1), TypedPropertyValue
          if (propId === 5 && pOff + 17 <= sEnd) {
            const vt = buf.readUInt16LE(pOff + 9);
            if (vt === 31 || vt === 30) {
              // VT_LPWSTR (31): u16 type, u16 pad, u32 charCount, UTF-16LE chars
              const count = buf.readUInt32LE(pOff + 13);
              const valStart = pOff + 17;
              if (vt === 31) {
                const byteLen = Math.min(Math.max(0, count * 2), pOff + propSize - valStart);
                return buf.toString('utf16le', valStart, valStart + byteLen).replace(/\0+$/, '').trim();
              }
              const byteLen = Math.min(Math.max(0, count), pOff + propSize - valStart);
              return buf.toString('latin1', valStart, valStart + byteLen).replace(/\0+$/, '').trim();
            }
          }
          pOff += propSize;
        }
      }
    }
    off += storageSize;
  }
  return '';
}

/**
 * Safe pure-JS [MS-SHLLINK] .lnk binary parser replacing Chromium's
 * shell.readShortcutLink() which triggers NOTREACHED (check.cc:376 / #46292)
 * on third-party Electron/InnoSetup shortcuts in Chromium 126.
 */
function parseLnkFile(shortcutPath) {
  const p = String(shortcutPath || '').trim();
  if (!p) return null;
  let buf;
  try {
    const st = fs.statSync(p);
    if (!st.isFile() || st.size < LNK_HEADER_SIZE || st.size > 1024 * 1024) return null;
    buf = fs.readFileSync(p);
  } catch {
    return null;
  }
  if (!buf || buf.length < LNK_HEADER_SIZE) return null;
  if (buf.readUInt32LE(0) !== LNK_HEADER_SIZE) return null;
  // Validate MS-SHLLINK LinkCLSID: 00021401-0000-0000-C000-000000000046
  const expectedClsid = Buffer.from('0114020000000000c000000000000046', 'hex');
  if (!buf.subarray(4, 20).equals(expectedClsid)) return null;

  const linkFlags = buf.readUInt32LE(0x14);
  const iconIndex = buf.readInt32LE(0x38);
  const isUnicode = (linkFlags & FLAG_IS_UNICODE) !== 0;

  let off = LNK_HEADER_SIZE;
  if ((linkFlags & FLAG_HAS_ID_LIST) !== 0) {
    if (off + 2 > buf.length) return null;
    const idListSize = buf.readUInt16LE(off);
    off += 2 + idListSize;
    if (off > buf.length) return null;
  }

  let localBasePath = '';
  let commonPathSuffix = '';
  if ((linkFlags & FLAG_HAS_LINK_INFO) !== 0 && off + 12 <= buf.length) {
    const linkInfoSize = buf.readUInt32LE(off);
    if (linkInfoSize >= 12 && off + linkInfoSize <= buf.length) {
      const liEnd = off + linkInfoSize;
      const liHdrSize = buf.readUInt32LE(off + 4);
      const liFlags = buf.readUInt32LE(off + 8);
      if ((liFlags & 0x01) !== 0) {
        if (liHdrSize >= 0x24 && off + 0x24 <= liEnd) {
          const baseUniOff = buf.readUInt32LE(off + 0x1C);
          const sufUniOff = buf.readUInt32LE(off + 0x20);
          if (baseUniOff >= liHdrSize && off + baseUniOff < liEnd) {
            localBasePath = readNullTerminatedUtf16(buf, off + baseUniOff, liEnd);
          }
          if (sufUniOff >= liHdrSize && off + sufUniOff < liEnd) {
            commonPathSuffix = readNullTerminatedUtf16(buf, off + sufUniOff, liEnd);
          }
        }
        if (!localBasePath && off + 0x1C <= liEnd) {
          const baseOff = buf.readUInt32LE(off + 0x10);
          const sufOff = buf.readUInt32LE(off + 0x18);
          if (baseOff >= liHdrSize && off + baseOff < liEnd) {
            localBasePath = readNullTerminatedAscii(buf, off + baseOff, liEnd);
          }
          if (!commonPathSuffix && sufOff >= liHdrSize && off + sufOff < liEnd) {
            commonPathSuffix = readNullTerminatedAscii(buf, off + sufOff, liEnd);
          }
        }
      }
      off = liEnd;
    }
  }

  const readStringData = () => {
    if (off + 2 > buf.length) return '';
    const charCount = buf.readUInt16LE(off);
    off += 2;
    const byteLen = charCount * (isUnicode ? 2 : 1);
    if (off + byteLen > buf.length) {
      off = buf.length;
      return '';
    }
    const str = buf.toString(isUnicode ? 'utf16le' : 'latin1', off, off + byteLen).trim();
    off += byteLen;
    return str;
  };

  let name = '';
  let relativePath = '';
  let workingDir = '';
  let args = '';
  let iconLocation = '';
  if ((linkFlags & FLAG_HAS_NAME) !== 0) name = readStringData();
  if ((linkFlags & FLAG_HAS_REL_PATH) !== 0) relativePath = readStringData();
  if ((linkFlags & FLAG_HAS_WORK_DIR) !== 0) workingDir = readStringData();
  if ((linkFlags & FLAG_HAS_ARGS) !== 0) args = readStringData();
  if ((linkFlags & FLAG_HAS_ICON_LOC) !== 0) iconLocation = readStringData();

  let envTarget = '';
  let aumid = '';
  while (off + 4 <= buf.length) {
    const blockSize = buf.readUInt32LE(off);
    if (blockSize < 4 || off + blockSize > buf.length) break;
    if (off + 8 <= buf.length) {
      const sig = buf.readUInt32LE(off + 4) >>> 0;
      if (sig === BLOCK_SIG_ENV_VAR && blockSize >= 0x314) {
        const uni = readNullTerminatedUtf16(buf, off + 8 + 260, off + blockSize);
        const asc = uni ? '' : readNullTerminatedAscii(buf, off + 8, off + 8 + 260);
        envTarget = expandWinEnv(uni || asc);
      } else if (sig === BLOCK_SIG_PROP_STORE && !aumid && blockSize > 8) {
        aumid = extractAumidFromPropertyStore(buf, off + 8, off + blockSize);
      }
    }
    off += blockSize;
  }

  let target = localBasePath;
  if (target && commonPathSuffix) {
    target = path.win32.join(target, commonPathSuffix);
  }
  if (!target && envTarget) {
    target = envTarget;
  }
  if (!target && relativePath) {
    const candidate = path.win32.resolve(path.win32.dirname(p), relativePath);
    if (fs.existsSync(candidate)) target = candidate;
  }
  target = expandWinEnv(target);
  const resolvedIcon = expandWinEnv(iconLocation);

  if (!target && !resolvedIcon && !aumid) return null;
  return {
    target,
    args,
    icon: resolvedIcon,
    iconIndex: Number.isFinite(iconIndex) ? iconIndex : 0,
    appUserModelId: aumid,
    workingDir: expandWinEnv(workingDir),
    description: name
  };
}

module.exports = { parseLnkFile };
