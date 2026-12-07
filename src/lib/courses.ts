import { prisma } from "@/lib/prisma";

export function listCoursesForInstructor(instructorId: string) {
  return prisma.course.findMany({
    where: { instructorId },
    include: { topic: true, enrollments: true },
    orderBy: { createdAt: "desc" },
  });
}

export function listCoursesForStudent(userId: string) {
  return prisma.course.findMany({
    where: { enrollments: { some: { userId } } },
    include: { topic: true, instructor: true },
    orderBy: { createdAt: "desc" },
  });
}

export function getCourseById(id: string) {
  return prisma.course.findUnique({
    where: { id },
    include: {
      topic: true,
      instructor: true,
      shippingLab: { select: { paused: true } },
      enrollments: { include: { user: true }, orderBy: { createdAt: "asc" } },
      gameSessions: {
        include: { game: true, participants: true, roundStates: true },
        orderBy: { createdAt: "desc" },
      },
      newsvendorSessions: {
        include: { game: true, participants: true, results: true },
        orderBy: { createdAt: "desc" },
      },
      tutorTopics: { orderBy: { createdAt: "desc" } },
    },
  });
}
