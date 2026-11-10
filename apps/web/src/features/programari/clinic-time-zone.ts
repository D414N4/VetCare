import { createPlugin } from '@fullcalendar/core';
import { NamedTimeZoneImpl } from '@fullcalendar/core/internal';
import { dayjs } from '../../utils/dates';

class DayjsTimeZone extends NamedTimeZoneImpl {
  offsetForArray(parts: number[]): number {
    const wallTime = dayjs
      .utc(0)
      .year(parts[0])
      .month(parts[1] ?? 0)
      .date(parts[2] ?? 1)
      .hour(parts[3] ?? 0)
      .minute(parts[4] ?? 0)
      .second(parts[5] ?? 0)
      .millisecond(parts[6] ?? 0);
    return dayjs
      .tz(wallTime.format('YYYY-MM-DD HH:mm:ss.SSS'), 'YYYY-MM-DD HH:mm:ss.SSS', this.timeZoneName)
      .utcOffset();
  }

  timestampToArray(milliseconds: number): number[] {
    const date = dayjs.utc(milliseconds).tz(this.timeZoneName);
    return [
      date.year(),
      date.month(),
      date.date(),
      date.hour(),
      date.minute(),
      date.second(),
      date.millisecond(),
    ];
  }
}

export const clinicTimeZonePlugin = createPlugin({
  name: 'vetcare-dayjs-timezone',
  namedTimeZonedImpl: DayjsTimeZone,
});
