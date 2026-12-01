import type { SplitAnchor } from "./splitTree"

export type TileDropTarget =
  | { kind: "anchor"; groupId: string; anchor: SplitAnchor }
  | { kind: "strip"; groupId: string }
  | { kind: "tab"; groupId: string; tileId: string; index: number }

export type TileDropResult =
  | { kind: "split"; groupId: string; anchor: SplitAnchor }
  | { kind: "move"; groupId: string; index?: number }
  | { kind: "reorder"; groupId: string; overTileId: string }
  | null

export type ResolveTileDropInput = {
  activeTileId: string
  activeGroupId: string
  over: TileDropTarget | null
}

export const resolveTileDrop = ({ activeTileId, activeGroupId, over }: ResolveTileDropInput): TileDropResult => {
  if (!over) return null
  switch (over.kind) {
    case "anchor":
      return { kind: "split", groupId: over.groupId, anchor: over.anchor }
    case "strip":
      return over.groupId === activeGroupId ? null : { kind: "move", groupId: over.groupId }
    case "tab":
      if (over.tileId === activeTileId) return null
      return over.groupId === activeGroupId
        ? { kind: "reorder", groupId: over.groupId, overTileId: over.tileId }
        : { kind: "move", groupId: over.groupId, index: over.index }
  }
}
