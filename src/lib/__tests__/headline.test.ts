import { describe, expect, it } from "vitest"
import { cleanHeadline } from "../headline"

describe("cleanHeadline", () => {
  it("strips an outlet tail", () => {
    expect(cleanHeadline("“DMK has fought! Tamil Nadu has won!”: MK Stalin over successful passage of Delimitation Bill - ANI News"))
      .toBe("“DMK has fought! Tamil Nadu has won!”: MK Stalin over successful passage of Delimitation Bill")
    expect(cleanHeadline("Sensex falls 500 points | Mint")).toBe("Sensex falls 500 points")
    expect(cleanHeadline("Modi meets Biden in Delhi - The Hindu")).toBe("Modi meets Biden in Delhi")
  })
  it("keeps headlines whose dash is part of the story", () => {
    expect(cleanHeadline("India vs Australia - 3rd Test")).toBe("India vs Australia - 3rd Test")
    expect(cleanHeadline("Delhi rains - roads flooded across the city")).toBe("Delhi rains - roads flooded across the city")
    expect(cleanHeadline("")).toBe("")
  })
})
