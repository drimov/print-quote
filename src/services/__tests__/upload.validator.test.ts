import { describe, expect, it } from "vite-plus/test"

import {
  isUploadBodyTooLarge,
  uploadFormMarginBytes
} from "@/services/upload.validator"

const megabyte = 1024 * 1024

describe("isUploadBodyTooLarge", () => {
  it("lets through a form up to the largest file and the margin of the form around it", () => {
    expect(isUploadBodyTooLarge("2048", megabyte)).toBe(false)
    expect(isUploadBodyTooLarge(String(megabyte + 1), megabyte)).toBe(false)
    expect(
      isUploadBodyTooLarge(String(megabyte + uploadFormMarginBytes), megabyte)
    ).toBe(false)
  })

  it("refuses a form well over the largest file, before it is read", () => {
    expect(
      isUploadBodyTooLarge(
        String(megabyte + uploadFormMarginBytes + 1),
        megabyte
      )
    ).toBe(true)
    expect(isUploadBodyTooLarge(String(60 * megabyte), 50 * megabyte)).toBe(
      true
    )
  })

  it("refuses a form whose size is not announced, or not a size", () => {
    expect(isUploadBodyTooLarge(null, megabyte)).toBe(true)
    expect(isUploadBodyTooLarge("", megabyte)).toBe(true)
    expect(isUploadBodyTooLarge("1e3", megabyte)).toBe(true)
    expect(isUploadBodyTooLarge("-1", megabyte)).toBe(true)
  })
})
