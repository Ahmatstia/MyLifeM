import React, { useState, useEffect } from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import type { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AppBottomSheet } from './app-bottom-sheet';
import { Button } from './button';
import { todayColors as c } from '@/theme/today';
import { space } from '@/theme/tokens';
import { formatLocalDate, shiftDate } from '@/shared/utils/local-date';

type NativeDateTimePickerComponent = typeof import('@react-native-community/datetimepicker').default;

const NativeDateTimePicker: NativeDateTimePickerComponent | null = (() => {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-community/datetimepicker');
    return (mod?.default ?? mod) as NativeDateTimePickerComponent;
  } catch {
    return null;
  }
})();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDateFromYYYYMMDD(dateStr?: string | null): Date {
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0, 0);
  }
  return new Date();
}

function toYYYYMMDD(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function toDateFromHHMM(timeStr?: string | null): Date {
  const d = new Date();
  if (timeStr && /^\d{2}:\d{2}$/.test(timeStr)) {
    const [h, m] = timeStr.split(':').map(Number);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      d.setHours(h, m, 0, 0);
      return d;
    }
  }
  d.setHours((d.getHours() + 1) % 24, 0, 0, 0);
  return d;
}

function toHHMM(d: Date): string {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatIndonesianDateShort(dateStr?: string | null): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
  const today = formatLocalDate();
  if (dateStr === today) return 'Hari ini';
  if (dateStr === shiftDate(today, 1)) return 'Besok';
  const d = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
}

export interface VisualDatePickerSheetProps {
  visible: boolean;
  value?: string | null;
  title?: string;
  allowClear?: boolean;
  onClose: () => void;
  onSelect: (dateStr: string | null) => void;
}

export const VisualDatePickerSheet: React.FC<VisualDatePickerSheetProps> = ({
  visible,
  value,
  title = 'Pilih tanggal',
  allowClear = true,
  onClose,
  onSelect,
}) => {
  const [draftDate, setDraftDate] = useState<Date>(() => toDateFromYYYYMMDD(value));

  useEffect(() => {
    if (visible) {
      setDraftDate(toDateFromYYYYMMDD(value));
    }
  }, [visible, value]);

  if (!visible) return null;

  // Android: langsung tampilkan modal kalender native bawaan OS
  if (Platform.OS === 'android' && NativeDateTimePicker) {
    const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
      onClose();
      if (event.type === 'set' && selected) {
        onSelect(toYYYYMMDD(selected));
      }
    };
    return (
      <NativeDateTimePicker
        value={draftDate}
        mode="date"
        display="default"
        onChange={handleAndroidChange}
      />
    );
  }

  // iOS: tampilkan native wheel picker di dalam modal sheet ringkas
  if (Platform.OS === 'ios' && NativeDateTimePicker) {
    return (
      <AppBottomSheet visible={visible} onClose={onClose} title={title}>
        <View style={styles.sheetBody}>
          <NativeDateTimePicker
            value={draftDate}
            mode="date"
            display="spinner"
            themeVariant="light"
            onChange={(_event, selected) => {
              if (selected) setDraftDate(selected);
            }}
          />
          <Button
            title={`Pilih · ${formatIndonesianDateShort(toYYYYMMDD(draftDate))}`}
            onPress={() => {
              onSelect(toYYYYMMDD(draftDate));
              onClose();
            }}
          />
          {allowClear && value ? (
            <Button
              title="Hapus tanggal"
              variant="text"
              onPress={() => {
                onSelect(null);
                onClose();
              }}
            />
          ) : null}
        </View>
      </AppBottomSheet>
    );
  }

  // Web fallback: native browser <input type="date"> di dalam modal
  return (
    <AppBottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.sheetBody}>
        <input
          type="date"
          value={toYYYYMMDD(draftDate)}
          onChange={(e) => {
            if (e.target.value) setDraftDate(toDateFromYYYYMMDD(e.target.value));
          }}
          style={webInputStyle}
        />
        <Button
          title={`Pilih · ${formatIndonesianDateShort(toYYYYMMDD(draftDate))}`}
          onPress={() => {
            onSelect(toYYYYMMDD(draftDate));
            onClose();
          }}
        />
        {allowClear && value ? (
          <Button
            title="Hapus tanggal"
            variant="text"
            onPress={() => {
              onSelect(null);
              onClose();
            }}
          />
        ) : null}
      </View>
    </AppBottomSheet>
  );
};

export interface VisualTimePickerSheetProps {
  visible: boolean;
  value?: string | null;
  title?: string;
  allowClear?: boolean;
  onClose: () => void;
  onSelect: (timeStr: string | null) => void;
}

export const VisualTimePickerSheet: React.FC<VisualTimePickerSheetProps> = ({
  visible,
  value,
  title = 'Pilih jam',
  allowClear = true,
  onClose,
  onSelect,
}) => {
  const [draftTime, setDraftTime] = useState<Date>(() => toDateFromHHMM(value));

  useEffect(() => {
    if (visible) {
      setDraftTime(toDateFromHHMM(value));
    }
  }, [visible, value]);

  if (!visible) return null;

  // Android: langsung tampilkan modal jam native (clock dial) bawaan OS
  if (Platform.OS === 'android' && NativeDateTimePicker) {
    const handleAndroidChange = (event: DateTimePickerEvent, selected?: Date) => {
      onClose();
      if (event.type === 'set' && selected) {
        onSelect(toHHMM(selected));
      }
    };
    return (
      <NativeDateTimePicker
        value={draftTime}
        mode="time"
        is24Hour
        display="default"
        onChange={handleAndroidChange}
      />
    );
  }

  // iOS: tampilkan native wheel time picker di dalam modal sheet ringkas
  if (Platform.OS === 'ios' && NativeDateTimePicker) {
    return (
      <AppBottomSheet visible={visible} onClose={onClose} title={title}>
        <View style={styles.sheetBody}>
          <NativeDateTimePicker
            value={draftTime}
            mode="time"
            is24Hour
            display="spinner"
            themeVariant="light"
            onChange={(_event, selected) => {
              if (selected) setDraftTime(selected);
            }}
          />
          <Button
            title={`Pilih jam ${toHHMM(draftTime)}`}
            onPress={() => {
              onSelect(toHHMM(draftTime));
              onClose();
            }}
          />
          {allowClear && value ? (
            <Button
              title="Hapus jam"
              variant="text"
              onPress={() => {
                onSelect(null);
                onClose();
              }}
            />
          ) : null}
        </View>
      </AppBottomSheet>
    );
  }

  // Web fallback: native browser <input type="time"> di dalam modal
  return (
    <AppBottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.sheetBody}>
        <input
          type="time"
          value={toHHMM(draftTime)}
          onChange={(e) => {
            if (e.target.value) setDraftTime(toDateFromHHMM(e.target.value));
          }}
          style={webInputStyle}
        />
        <Button
          title={`Pilih jam ${toHHMM(draftTime)}`}
          onPress={() => {
            onSelect(toHHMM(draftTime));
            onClose();
          }}
        />
        {allowClear && value ? (
          <Button
            title="Hapus jam"
            variant="text"
            onPress={() => {
              onSelect(null);
              onClose();
            }}
          />
        ) : null}
      </View>
    </AppBottomSheet>
  );
};

const webInputStyle: React.CSSProperties = {
  width: '100%',
  height: 48,
  borderRadius: 14,
  border: `1px solid ${c.line}`,
  backgroundColor: c.paper,
  color: c.ink,
  fontSize: 18,
  padding: '0 14px',
  boxSizing: 'border-box',
};

const styles = StyleSheet.create({
  sheetBody: {
    gap: space[3],
  },
});
