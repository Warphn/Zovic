import { describe, expect, it } from "bun:test"
import { formatPlanPrice, pricePerPerson, planType } from "./rules"

describe("plan types", () => {
  it("shows the monthly price in reais", () => {
    // Intl puts a no-break space between the symbol and the number
    expect(formatPlanPrice(planType("individual").price)).toBe("R$\u00a012,99")
    expect(formatPlanPrice(planType("family").price)).toBe("R$\u00a029,99")
  })

  it("splits the family plan by its 4 people", () => {
    expect(formatPlanPrice(pricePerPerson(planType("family")))).toBe("R$ 7,50")
    expect(pricePerPerson(planType("individual"))).toBe(planType("individual").price)
  })
})
