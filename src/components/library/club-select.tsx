import { SelectField } from '#/components/ui/field'

export type ClubChoice = { id: string; name: string }

/** Keeps something for yourself, or shares it with who runs a club with you. */
export function ClubSelect({
  clubs,
  ...props
}: {
  clubs: ClubChoice[]
} & Omit<React.ComponentProps<'select'>, 'children'>) {
  if (clubs.length === 0) return null
  return (
    <SelectField
      label="Who can use it"
      hint="The organizers of the club can use and change it too."
      {...props}
    >
      <option value="">Just you</option>
      {clubs.map((club) => (
        <option key={club.id} value={club.id}>
          Organizers of {club.name}
        </option>
      ))}
    </SelectField>
  )
}
