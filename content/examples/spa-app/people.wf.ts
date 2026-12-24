export interface User {
  id: number
  name: string
  role: string
}

export const users: User[] = [
  { id: 1, name: "Ada", role: "Engineer" },
  { id: 2, name: "Grace", role: "Admiral" },
  { id: 3, name: "Linus", role: "Maintainer" },
]

/** Pretends to fetch: resolves a little later, like an API would. */
export function findUser(id: number): Promise<User | undefined> {
  return new Promise((resolve) => setTimeout(() => resolve(users.find((u) => u.id === id)), 150))
}
