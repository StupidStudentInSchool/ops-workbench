import { relations } from "drizzle-orm/relations";
import { plans } from "./schema";

export const plansRelations = relations(plans, ({one, many}) => ({
	plan: one(plans, {
		fields: [plans.parentId],
		references: [plans.id],
		relationName: "plans_parentId_plans_id"
	}),
	plans: many(plans, {
		relationName: "plans_parentId_plans_id"
	}),
}));