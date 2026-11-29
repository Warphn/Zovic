import { describe, expect, it } from "bun:test"
import { changeRoleLabel, unavailableActions } from "./admin-user-actions"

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
