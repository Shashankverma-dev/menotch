// =============================================================================
// MeNotch: World Clock & Remote Team Timezone Tracker (Vayli-inspired)
// =============================================================================

class WorldClockManager {
  constructor() {
    this.cities = [
      { id: 'sf', name: 'San Francisco', zone: 'America/Los_Angeles', label: 'Pacific' },
      { id: 'nyc', name: 'New York', zone: 'America/New_York', label: 'Eastern' },
      { id: 'lon', name: 'London', zone: 'Europe/London', label: 'GMT/BST' },
      { id: 'ams', name: 'Amsterdam', zone: 'Europe/Amsterdam', label: 'CET' },
      { id: 'del', name: 'New Delhi', zone: 'Asia/Kolkata', label: 'IST' },
      { id: 'tyo', name: 'Tokyo', zone: 'Asia/Tokyo', label: 'JST' }
    ];
  }

  getClocks() {
    const now = new Date();
    const localOffsetMin = -now.getTimezoneOffset(); // local offset in minutes

    return this.cities.map(city => {
      try {
        const timeFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: city.zone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });

        const hourFormatter = new Intl.DateTimeFormat('en-US', {
          timeZone: city.zone,
          hour: 'numeric',
          hour12: false
        });

        const parts = timeFormatter.formatToParts(now);
        const timeStr = timeFormatter.format(now);
        const hour = parseInt(hourFormatter.format(now), 10);
        const isDay = hour >= 7 && hour < 19;

        // Calculate time difference
        const cityDate = new Date(now.toLocaleString('en-US', { timeZone: city.zone }));
        const localDate = new Date(now.toLocaleString('en-US'));
        const diffHours = (cityDate.getTime() - localDate.getTime()) / (3600 * 1000);
        let diffStr = 'Local';
        if (Math.abs(diffHours) > 0.1) {
          const sign = diffHours > 0 ? '+' : '';
          diffStr = `${sign}${diffHours.toFixed(1).replace('.0', '')}h`;
        }

        return {
          id: city.id,
          name: city.name,
          zone: city.zone,
          label: city.label,
          time: timeStr,
          isDay,
          diff: diffStr
        };
      } catch (e) {
        return {
          id: city.id,
          name: city.name,
          time: '--:--',
          isDay: true,
          diff: '0h'
        };
      }
    });
  }
}

module.exports = WorldClockManager;

