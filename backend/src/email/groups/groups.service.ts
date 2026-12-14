import { prisma } from "../../lib/prisma";
import { groupsRepo } from "./groups.repo";
import { GroupType } from "@prisma/client";

interface DynamicFilterCondition {
  attribute: string;
  operator: "equals" | "not_equals" | "contains" | "in" | "not_in" | "exists" | "not_exists";
  value: any;
}

interface DynamicFilters {
  conditions: DynamicFilterCondition[];
  logic: "AND" | "OR";
}

export const groupsService = {
  async createStaticGroup(
    userId: string,
    name: string,
    contactIds: string[]
  ): Promise<any> {
    const group = await groupsRepo.createGroup(userId, name, GroupType.STATIC);
    if (contactIds.length > 0) {
      await groupsRepo.addMembersToGroup(group.id, contactIds);
    }
    return group;
  },

  async createDynamicGroup(
    userId: string,
    name: string,
    filters: DynamicFilters
  ): Promise<any> {
    return groupsRepo.createGroup(userId, name, GroupType.DYNAMIC, filters);
  },

  async previewDynamicGroup(
    userId: string,
    filters: DynamicFilters
  ): Promise<{ count: number; contacts: any[] }> {
    const contacts = await prisma.contact.findMany({
      where: { userId, status: "ACTIVE" },
      take: 100,
    });

    const matching = this.evaluateDynamicFilters(filters, contacts);

    return {
      count: matching.length,
      contacts: matching,
    };
  },

  async resolveGroupToContactIds(groupId: string): Promise<string[]> {
    const group = await prisma.contactGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) {
      return [];
    }

    if (group.type === GroupType.STATIC) {
      return groupsRepo.resolveGroupContacts(groupId);
    }

    if (group.type === GroupType.DYNAMIC) {
      const filters = group.filters as DynamicFilters;
      const contacts = await prisma.contact.findMany({
        where: { userId: group.userId, status: "ACTIVE" },
      });

      const matching = this.evaluateDynamicFilters(filters, contacts);
      return matching.map((c) => c.id);
    }

    return [];
  },

  evaluateDynamicFilters(
    filters: DynamicFilters,
    contacts: any[]
  ): any[] {
    return contacts.filter((contact) => {
      const results = filters.conditions.map((cond) =>
        this.evaluateCondition(cond, contact.attributes || {})
      );

      return filters.logic === "AND"
        ? results.every((r) => r)
        : results.some((r) => r);
    });
  },

  private evaluateCondition(
    condition: DynamicFilterCondition,
    attributes: Record<string, any>
  ): boolean {
    const { attribute, operator, value } = condition;
    const attrValue = attributes[attribute];

    switch (operator) {
      case "equals":
        return attrValue === value;
      case "not_equals":
        return attrValue !== value;
      case "contains":
        return typeof attrValue === "string"
          ? attrValue.toLowerCase().includes(String(value).toLowerCase())
          : false;
      case "in":
        return Array.isArray(value)
          ? value.includes(attrValue)
          : false;
      case "not_in":
        return Array.isArray(value)
          ? !value.includes(attrValue)
          : true;
      case "exists":
        return attrValue !== null && attrValue !== undefined;
      case "not_exists":
        return attrValue === null || attrValue === undefined;
      default:
        return false;
    }
  },

  async getGroupWithMembers(
    groupId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<any> {
    const group = await prisma.contactGroup.findUnique({
      where: { id: groupId },
    });

    if (!group) {
      return null;
    }

    if (group.type === GroupType.STATIC) {
      const { members, total } = await groupsRepo.getGroupMembers(
        groupId,
        page,
        limit
      );
      return {
        ...group,
        members: members.map((m) => m.contact),
        total,
      };
    }

    if (group.type === GroupType.DYNAMIC) {
      const filters = group.filters as DynamicFilters;
      const total = await prisma.contact.count({
        where: { userId: group.userId, status: "ACTIVE" },
      });

      const contacts = await prisma.contact.findMany({
        where: { userId: group.userId, status: "ACTIVE" },
        skip: (page - 1) * limit,
        take: limit,
      });

      const matching = this.evaluateDynamicFilters(filters, contacts);

      return {
        ...group,
        members: matching,
        total,
      };
    }

    return null;
  },
};
