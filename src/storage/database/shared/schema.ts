import { pgTable, serial, timestamp, index, unique, pgPolicy, varchar, jsonb, text, integer, boolean, date, foreignKey } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const siteConfig = pgTable("site_config", {
	id: serial().primaryKey().notNull(),
	configKey: varchar("config_key", { length: 100 }).notNull(),
	configValue: jsonb("config_value").notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("site_config_key_idx").using("btree", table.configKey.asc().nullsLast().op("text_ops")),
	unique("site_config_config_key_unique").on(table.configKey),
	pgPolicy("site_config_允许公开删除", { as: "permissive", for: "delete", to: ["public"], using: sql`true` }),
	pgPolicy("site_config_允许公开更新", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("site_config_允许公开写入", { as: "permissive", for: "insert", to: ["public"] }),
	pgPolicy("site_config_允许公开读取", { as: "permissive", for: "select", to: ["public"] }),
]);

export const skills = pgTable("skills", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	nameEn: varchar("name_en", { length: 100 }),
	description: text().notNull(),
	descriptionEn: text("description_en"),
	icon: varchar({ length: 50 }).notNull(),
	progress: integer().default(80),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("skills_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("skills_sort_idx").using("btree", table.sortOrder.asc().nullsLast().op("int4_ops")),
	pgPolicy("skills_允许公开删除", { as: "permissive", for: "delete", to: ["public"], using: sql`true` }),
	pgPolicy("skills_允许公开更新", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("skills_允许公开写入", { as: "permissive", for: "insert", to: ["public"] }),
	pgPolicy("skills_允许公开读取", { as: "permissive", for: "select", to: ["public"] }),
]);

export const tools = pgTable("tools", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 100 }).notNull(),
	nameEn: varchar("name_en", { length: 100 }),
	description: text(),
	descriptionEn: text("description_en"),
	icon: varchar({ length: 100 }),
	url: varchar({ length: 500 }).notNull(),
	category: varchar({ length: 50 }).default('general'),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("tools_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("tools_category_idx").using("btree", table.category.asc().nullsLast().op("text_ops")),
	index("tools_sort_idx").using("btree", table.sortOrder.asc().nullsLast().op("int4_ops")),
	pgPolicy("tools_允许公开删除", { as: "permissive", for: "delete", to: ["public"], using: sql`true` }),
	pgPolicy("tools_允许公开更新", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("tools_允许公开写入", { as: "permissive", for: "insert", to: ["public"] }),
	pgPolicy("tools_允许公开读取", { as: "permissive", for: "select", to: ["public"] }),
]);

export const projects = pgTable("projects", {
	id: serial().primaryKey().notNull(),
	title: varchar({ length: 200 }).notNull(),
	titleEn: varchar("title_en", { length: 200 }),
	description: text().notNull(),
	descriptionEn: text("description_en"),
	tags: jsonb().default([]).notNull(),
	imageUrl: varchar("image_url", { length: 500 }),
	projectUrl: varchar("project_url", { length: 500 }),
	sourceUrl: varchar("source_url", { length: 500 }),
	sortOrder: integer("sort_order").default(0),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	projectType: varchar("project_type", { length: 20 }).default('link'),
	content: text(),
	videoUrl: varchar("video_url", { length: 500 }),
}, (table) => [
	index("projects_active_idx").using("btree", table.isActive.asc().nullsLast().op("bool_ops")),
	index("projects_sort_idx").using("btree", table.sortOrder.asc().nullsLast().op("int4_ops")),
	pgPolicy("projects_允许公开删除", { as: "permissive", for: "delete", to: ["public"], using: sql`true` }),
	pgPolicy("projects_允许公开更新", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("projects_允许公开写入", { as: "permissive", for: "insert", to: ["public"] }),
	pgPolicy("projects_允许公开读取", { as: "permissive", for: "select", to: ["public"] }),
]);

export const todos = pgTable("todos", {
	id: serial().primaryKey().notNull(),
	content: text().notNull(),
	contentEn: text("content_en"),
	priority: integer().default(0),
	completed: boolean().default(false),
	dueDate: date("due_date"),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	completedAt: timestamp("completed_at", { withTimezone: true, mode: 'string' }),
}, (table) => [
	index("idx_todos_completed").using("btree", table.completed.asc().nullsLast().op("bool_ops")),
	index("idx_todos_due_date").using("btree", table.dueDate.asc().nullsLast().op("date_ops")),
]);

export const plans = pgTable("plans", {
	id: serial().primaryKey().notNull(),
	title: text().notNull(),
	titleEn: text("title_en"),
	description: text(),
	descriptionEn: text("description_en"),
	level: text().default('month'),
	progress: integer().default(0),
	parentId: integer("parent_id"),
	status: text().default('active'),
	startDate: date("start_date"),
	endDate: date("end_date"),
	sortOrder: integer("sort_order").default(0),
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("idx_plans_level").using("btree", table.level.asc().nullsLast().op("text_ops")),
	index("idx_plans_parent_id").using("btree", table.parentId.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [table.id],
			name: "plans_parent_id_fkey"
		}),
]);

export const meetings = pgTable("meetings", {
	id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
	title: varchar({ length: 200 }).notNull(),
	date: timestamp("date", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	duration: integer().default(0),
	
	// Audio file
	audioUrl: varchar("audio_url", { length: 500 }),
	
	// Transcription
	transcript: jsonb().default([]),
	rawTranscript: text("raw_transcript"),
	
	// AI generated content
	summary: text(),
	topics: jsonb().default([]),
	actionItems: jsonb("action_items").default([]),
	
	// Metadata
	participants: jsonb().default([]),
	tags: jsonb().default([]),
	status: varchar({ length: 20 }).default('draft'),
	
	createdAt: timestamp("created_at", { withTimezone: true, mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
}, (table) => [
	index("meetings_date_idx").using("btree", table.date.asc().nullsLast().op("timestamptz_ops")),
	index("meetings_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	pgPolicy("meetings_允许公开删除", { as: "permissive", for: "delete", to: ["public"], using: sql`true` }),
	pgPolicy("meetings_允许公开更新", { as: "permissive", for: "update", to: ["public"] }),
	pgPolicy("meetings_允许公开写入", { as: "permissive", for: "insert", to: ["public"] }),
	pgPolicy("meetings_允许公开读取", { as: "permissive", for: "select", to: ["public"] }),
]);
