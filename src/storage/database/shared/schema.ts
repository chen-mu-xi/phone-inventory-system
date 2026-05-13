import { sql } from "drizzle-orm";
import { pgTable, serial, text, varchar, timestamp, index } from "drizzle-orm/pg-core";

export const healthCheck = pgTable("health_check", {
  id: serial().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const phoneRecords = pgTable(
  "phone_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    model: varchar("model", { length: 255 }).notNull(),
    serial_number: varchar("serial_number", { length: 255 }).notNull(),
    status: varchar("status", { length: 20 }).notNull().default("入库"),
    entry_time: timestamp("entry_time", { withTimezone: true }).defaultNow().notNull(),
    receiver: varchar("receiver", { length: 128 }).notNull(),
    outbound_time: timestamp("outbound_time", { withTimezone: true }),
    outbound_person: varchar("outbound_person", { length: 128 }),
    notes: text("notes"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updated_at: timestamp("updated_at", { withTimezone: true }),
  },
  (table) => [
    index("phone_records_status_idx").on(table.status),
    index("phone_records_serial_number_idx").on(table.serial_number),
    index("phone_records_created_at_idx").on(table.created_at),
  ]
);
