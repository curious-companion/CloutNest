import { prisma } from '../../lib/prisma';
import { GroupType, ContactGroup, ContactGroupMember } from "@prisma/client";

export const groupsRepo = {
  async createGroup(
    userId: string,
    name: string,
    type: GroupType,
    filters?: any
  ): Promise<ContactGroup> {
    return prisma.contactGroup.create({
      data: {
        userId,
        name,
        type,
        filters,
      },
    });
  },

  async findGroupsByUser(userId: string): Promise<ContactGroup[]> {
    return prisma.contactGroup.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  async findGroupById(id: string, userId: string): Promise<ContactGroup | null> {
    return prisma.contactGroup.findFirst({
      where: { id, userId },
    });
  },

  async updateGroup(
    id: string,
    userId: string,
    data: { name?: string; filters?: any; type?: GroupType }
  ): Promise<ContactGroup> {
    return prisma.contactGroup.update({
      where: { id },
      data: {
        ...data,
      },
    });
  },

  async deleteGroup(id: string, userId: string): Promise<void> {
    await prisma.contactGroup.delete({
      where: { id },
    });
  },

  async addMembersToGroup(
    groupId: string,
    contactIds: string[]
  ): Promise<void> {
    const data = contactIds.map((contactId) => ({
      groupId,
      contactId,
    }));

    await prisma.contactGroupMember.createMany({
      data,
      skipDuplicates: true,
    });
  },

  async removeMemberFromGroup(groupId: string, contactId: string): Promise<void> {
    await prisma.contactGroupMember.deleteMany({
      where: {
        groupId,
        contactId,
      },
    });
  },

  async getGroupMembers(
    groupId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ members: any[]; total: number }> {
    const skip = (page - 1) * limit;

    const [members, total] = await Promise.all([
      prisma.contactGroupMember.findMany({
        where: { groupId },
        include: { contact: true },
        skip,
        take: limit,
        orderBy: { addedAt: "desc" },
      }),
      prisma.contactGroupMember.count({
        where: { groupId },
      }),
    ]);

    return { members, total };
  },

  async resolveGroupContacts(groupId: string): Promise<string[]> {
    const members = await prisma.contactGroupMember.findMany({
      where: { groupId },
      select: { contactId: true },
    });

    return members.map((m) => m.contactId);
  },

  async resolveGroupContactsWithDetails(groupId: string): Promise<any[]> {
    const members = await prisma.contactGroupMember.findMany({
      where: { groupId },
      include: { contact: true },
    });

    return members.map((m) => m.contact);
  },
};
