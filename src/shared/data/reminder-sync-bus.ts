type VoidListener = () => void;
type TaskIdListener = (taskId: string) => void;

const calendarResyncListeners = new Set<VoidListener>();
const alarmResyncListeners = new Set<VoidListener>();
const clearRingingListeners = new Set<TaskIdListener>();
const clearSilencedListeners = new Set<TaskIdListener>();

export function subscribeCalendarResync(listener: VoidListener): () => void {
  calendarResyncListeners.add(listener);
  return () => {
    calendarResyncListeners.delete(listener);
  };
}

export function requestCalendarResync(): void {
  for (const listener of calendarResyncListeners) {
    listener();
  }
}

export function subscribeAlarmResync(listener: VoidListener): () => void {
  alarmResyncListeners.add(listener);
  return () => {
    alarmResyncListeners.delete(listener);
  };
}

export function requestAlarmResync(): void {
  for (const listener of alarmResyncListeners) {
    listener();
  }
}

export function subscribeClearRingingAlarm(listener: TaskIdListener): () => void {
  clearRingingListeners.add(listener);
  return () => {
    clearRingingListeners.delete(listener);
  };
}

export function requestClearRingingAlarm(taskId: string): void {
  for (const listener of clearRingingListeners) {
    listener(taskId);
  }
}

export function subscribeClearSilencedAlarm(listener: TaskIdListener): () => void {
  clearSilencedListeners.add(listener);
  return () => {
    clearSilencedListeners.delete(listener);
  };
}

export function requestClearSilencedAlarm(taskId: string): void {
  for (const listener of clearSilencedListeners) {
    listener(taskId);
  }
}
