import { createServerFn } from "@tanstack/react-start"

import { addClient, listClients } from "@/services/clients.service"
import { newClientValidator } from "@/services/clients.validator"
import { run } from "@/services/runtime"

export const listClientsFn = createServerFn({ method: "GET" }).handler(() =>
  run(listClients)
)

export const addClientFn = createServerFn({ method: "POST" })
  .validator(newClientValidator)
  .handler(({ data }) => run(addClient(data)))
