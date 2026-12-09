import { expect, type APIRequestContext } from "@playwright/test"

// Mailpit (compose.yml, CI service) catches every email the app sends; its
// API reads them back.
const mailpit = "http://localhost:8025/api/v1"

type Address = { Name: string; Address: string }

export type Mail = {
  ID: string
  From: Address
  To: Address[]
  Subject: string
  Attachments: { PartID: string; FileName: string; ContentType: string }[]
}

// The one email of this exact subject, waited for: give each run its own
// subject, the inbox keeps the emails of the other runs.
export async function findMail(
  request: APIRequestContext,
  subject: string
): Promise<Mail> {
  const search = async () => {
    const response = await request.get(`${mailpit}/search`, {
      params: { query: `subject:"${subject}"` }
    })
    const found = (await response.json()) as {
      messages: { ID: string; Subject: string }[]
    }
    return found.messages.filter((message) => message.Subject === subject)
  }
  await expect.poll(async () => (await search()).length).toBe(1)
  const [message] = await search()
  const response = await request.get(`${mailpit}/message/${message?.ID}`)
  return (await response.json()) as Mail
}

// The bytes of an attachment of an email.
export async function attachmentOf(
  request: APIRequestContext,
  mail: Mail,
  partId: string
) {
  const response = await request.get(
    `${mailpit}/message/${mail.ID}/part/${partId}`
  )
  return response.body()
}
