/** The signed-in person, as every page and permission check sees them. */
export type Viewer = {
  id: string
  username: string
  image: string | null
  isAdmin: boolean
}
