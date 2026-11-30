import { describe, expect, it } from "bun:test"
import { changeRoleLabel, groupAccounts, unavailableActions } from "./admin-user-actions"

const SELF_ID = 1

describe("unavailableActions", () => {
  it("leaves every action available for another active account", () => {
    expect(unavailableActions({ id: 2, role: "assinante", deletedAt: null }, SELF_ID)).toEqual({ changeRole: null, remove: null })
  })

  it("explains that the admin cannot remove their own account, but can change their own role", () => {
    expect(unavailableActions({ id: SELF_ID, role: "admin", deletedAt: null }, SELF_ID)).toEqual({
      changeRole: null,
      remove: "Você não pode remover a sua própria conta.",
    })
  })

  it("explains that a removed account cannot be removed again nor change role", () => {
    expect(unavailableActions({ id: 3, role: "assinante", deletedAt: "2026-11-20T12:00:00.000Z" }, SELF_ID)).toEqual({
      changeRole: "Esta conta foi removida e não pode mudar de papel.",
      remove: "Esta conta já foi removida.",
    })
  })
})

describe("changeRoleLabel", () => {
  it("keeps the texts the buttons had", () => {
    expect(changeRoleLabel({ id: 2, role: "admin", deletedAt: null })).toBe("Remover admin")
    expect(changeRoleLabel({ id: 2, role: "assinante", deletedAt: null })).toBe("Tornar admin")
  })
})

describe("groupAccounts", () => {
  it("puts active admins, active subscribers and removed accounts in their sections, in the API's order", () => {
    const accounts = [
      { id: 1, role: "admin" as const, deletedAt: null },
      { id: 2, role: "assinante" as const, deletedAt: null },
      { id: 3, role: "admin" as const, deletedAt: "2026-11-20T12:00:00.000Z" },
      { id: 4, role: "admin" as const, deletedAt: null },
      { id: 5, role: "assinante" as const, deletedAt: "2026-11-21T12:00:00.000Z" },
    ]

    const groups = groupAccounts(accounts)

    expect(groups.admins.map((account) => account.id)).toEqual([1, 4])
    expect(groups.subscribers.map((account) => account.id)).toEqual([2])
    expect(groups.removed.map((account) => account.id)).toEqual([3, 5])
  })
})
