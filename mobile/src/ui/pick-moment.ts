import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { clockOf, dayOf } from "@core/dates";
import type { ClockTime, ISODate } from "@core/types";

/** Android's own clock and calendar. The .web version is only there to try the app in a browser. */
export function pickTime(value: ClockTime | undefined, onPick: (time: ClockTime) => void) {
  const start = new Date();
  if (value) start.setHours(Number(value.slice(0, 2)), Number(value.slice(3)), 0, 0);
  DateTimePickerAndroid.open({ value: start, mode: "time", is24Hour: false, onValueChange: (_, date) => onPick(clockOf(date)) });
}

export function pickDate(value: ISODate, onPick: (date: ISODate) => void, min?: ISODate) {
  const noon = (date: ISODate) => new Date(`${date}T12:00:00`);
  DateTimePickerAndroid.open({ value: noon(value), mode: "date", minimumDate: min ? noon(min) : undefined, onValueChange: (_, date) => onPick(dayOf(date)) });
}
