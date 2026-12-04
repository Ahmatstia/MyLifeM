import type {
  AgendaEventEntity,
  CreateAgendaInput,
} from '../entities/agenda.entity';

export interface AgendaRepository {
  getEventsForDate(dateStr: string): Promise<AgendaEventEntity[]>;
  getEventById(id: string): Promise<AgendaEventEntity | null>;
  getReminderEvents(): Promise<AgendaEventEntity[]>;
  createEvent(input: CreateAgendaInput): Promise<AgendaEventEntity>;
  updateEvent(id: string, input: CreateAgendaInput): Promise<AgendaEventEntity>;
  linkEventToTask(id: string): Promise<AgendaEventEntity>;
  toggleEventCompletion(id: string, isCompleted: boolean): Promise<void>;
  deleteEvent(id: string): Promise<void>;
}
