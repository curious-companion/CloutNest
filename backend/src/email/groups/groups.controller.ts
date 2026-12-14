import { Request, Response } from "express";
import { groupsRepo } from "./groups.repo";
import { groupsService } from "./groups.service";
import { prisma } from "../../lib/prisma";

export const groupsController = {
  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { name, type, contactIds, filters } = req.body;

      if (!name || !type) {
        res.status(400).json({ error: "Name and type are required" });
        return;
      }

      let group;

      if (type === "STATIC") {
        group = await groupsService.createStaticGroup(
          userId,
          name,
          contactIds || []
        );
      } else if (type === "DYNAMIC") {
        if (!filters) {
          res.status(400).json({ error: "Filters are required for dynamic groups" });
          return;
        }
        group = await groupsService.createDynamicGroup(userId, name, filters);
      } else {
        res.status(400).json({ error: "Invalid group type" });
        return;
      }

      res.json(group);
    } catch (error) {
      console.error("Create group error:", error);
      res.status(500).json({ error: "Failed to create group" });
    }
  },

  async list(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const groups = await groupsRepo.findGroupsByUser(userId);

      const groupsWithCounts = await Promise.all(
        groups.map(async (group) => {
          const count = await prisma.contactGroupMember.count({
            where: { groupId: group.id },
          });
          return { ...group, memberCount: count };
        })
      );

      res.json(groupsWithCounts);
    } catch (error) {
      console.error("List groups error:", error);
      res.status(500).json({ error: "Failed to list groups" });
    }
  },

  async get(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      const groupWithMembers = await groupsService.getGroupWithMembers(
        id,
        page,
        limit
      );

      res.json(groupWithMembers);
    } catch (error) {
      console.error("Get group error:", error);
      res.status(500).json({ error: "Failed to get group" });
    }
  },

  async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id } = req.params;
      const { name, filters, type } = req.body;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      const updated = await groupsRepo.updateGroup(id, userId, {
        name,
        filters,
        type,
      });

      res.json(updated);
    } catch (error) {
      console.error("Update group error:", error);
      res.status(500).json({ error: "Failed to update group" });
    }
  },

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id } = req.params;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      await groupsRepo.deleteGroup(id, userId);

      res.json({ success: true });
    } catch (error) {
      console.error("Delete group error:", error);
      res.status(500).json({ error: "Failed to delete group" });
    }
  },

  async addContacts(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id } = req.params;
      const { contactIds } = req.body;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      if (!Array.isArray(contactIds) || contactIds.length === 0) {
        res.status(400).json({ error: "contactIds array is required" });
        return;
      }

      await groupsRepo.addMembersToGroup(id, contactIds);

      res.json({ success: true, added: contactIds.length });
    } catch (error) {
      console.error("Add contacts error:", error);
      res.status(500).json({ error: "Failed to add contacts" });
    }
  },

  async removeContact(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id, contactId } = req.params;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      await groupsRepo.removeMemberFromGroup(id, contactId);

      res.json({ success: true });
    } catch (error) {
      console.error("Remove contact error:", error);
      res.status(500).json({ error: "Failed to remove contact" });
    }
  },

  async preview(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { id } = req.params;

      const group = await groupsRepo.findGroupById(id, userId);

      if (!group) {
        res.status(404).json({ error: "Group not found" });
        return;
      }

      if (group.type === "DYNAMIC") {
        const result = await groupsService.previewDynamicGroup(
          userId,
          group.filters as any
        );
        res.json(result);
      } else {
        const members = await groupsRepo.resolveGroupContactsWithDetails(id);
        res.json({
          count: members.length,
          contacts: members,
        });
      }
    } catch (error) {
      console.error("Preview group error:", error);
      res.status(500).json({ error: "Failed to preview group" });
    }
  },

  async previewDynamic(req: Request, res: Response): Promise<void> {
    try {
      const userId = (req as any).userId;
      const { filters } = req.body;

      if (!filters) {
        res.status(400).json({ error: "Filters are required" });
        return;
      }

      const result = await groupsService.previewDynamicGroup(userId, filters);

      res.json(result);
    } catch (error) {
      console.error("Preview dynamic error:", error);
      res.status(500).json({ error: "Failed to preview filters" });
    }
  },
};
