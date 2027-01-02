# How to write a city

A city is one JSON file in this folder. Open `http://localhost:5173/?city=garden` to drive in `garden.json`. Without `?city=` you drive in `center.json`. There is no build: save the file and load the page again.

If something is wrong, the page shows what it is and where, and nothing else. Correct it and press "Try again".

## The idea

The city is a map of blocks seen from above, and streets are blocks too. Each character of `map` is one block:

```json
{
  "name": "Example",
  "seeds": { "houses": 1, "trees": 2 },
  "spawn": { "line": 2, "character": 3, "heading": "down", "meters": 20 },
  "legend": { "=": "street", "#": "avenue", "H": "houses", "P": "park" },
  "columns": [
    { "kind": "street", "name": "Calle del Mar" },
    { "size": 70 },
    { "kind": "avenue", "name": "Avenida del Sur" },
    { "size": 80 },
    { "kind": "street", "name": "Calle Alta" }
  ],
  "rows": [
    { "kind": "street", "name": "Calle del Faro" },
    { "size": 65 },
    { "kind": "avenue", "name": "Avenida del Este" },
    { "size": 75 },
    { "kind": "street", "name": "Calle Baja" }
  ],
  "map": ["==#==", "=H#H=", "#####", "=P#HH", "==#HH"]
}
```

In the corner of this city there is no street: one big block of houses takes its place.

Draw only where the streets go. The simulator works out the rest from the blocks around each one: bends, T junctions, crossings, dead ends, traffic lights, stop signs, zebra crossings, sidewalks, lamps, street names, and the ways for cars and people.

## Each part

| Entry     | What it is                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| `name`    | Name of the city                                                                                                 |
| `legend`  | What each symbol of the map is. Kinds: `street`, `avenue`, `houses`, `park`                                      |
| `columns` | One entry per character of a line, from left to right                                                            |
| `rows`    | One entry per line, from top to bottom                                                                           |
| `map`     | Lines of text, all as long as `columns`                                                                          |
| `seeds`   | Two whole numbers. Others give other houses and trees in the same places                                         |
| `spawn`   | Where the drive begins: `line` and `character` from 1, `heading` on the map, and `meters` from the block's start |
| `$schema` | Optional. `"./city.schema.json"` makes editors help you                                                          |

A column or row is one of two things:

- A street: `{ "kind": "street", "name": "Calle Mayor" }`. Its width comes from the kind: 8 m for a street with one lane each way, 14.5 m for an avenue with two. The limit is 30 or 50; `"limitKmh": 20` changes it.
- Room for blocks: `{ "size": 70 }`, in meters from street to street.

## Rules

1. Streets and blocks take turns: after a column with a street comes one with a `size`, and the same for rows.
2. There is exactly one avenue in `columns` and one in `rows`. They go from edge to edge without a gap, and not along the edge of the city, because the highway begins at their four ends.
3. Where a street crosses the avenue, the block is `avenue`, the wider one.
4. To take away a piece of street, put `houses` or `park` there. Blocks that touch become one bigger block.
5. Every street is joined to the rest.
6. Two streets cannot end at the same corner. Join them with a street there, or take one away.
7. A `size` is from 45 to 300 m, and the city reaches at most 180 m from each avenue to the edge: add up the sizes, 8 m per street and 7.25 m for half of the avenue.
8. The drive begins on a street, looking along it, at least 3 m from the ends of the block.

Good to know:

- 60 to 80 m is a normal size. Long blocks come from taking streets away.
- A street that leads nowhere is fine for the player, but traffic does not go in.
- In a T junction, the street that ends has the stop sign. In a crossing, the ones that go up and down the map do. Avenues have traffic lights.

## Check a city without the page

```sh
pnpm vitest run src/features/driving/sim/city/shipped.test.ts
```

It checks every file of this folder and says what is wrong in each.
