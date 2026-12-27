/**
 * @emboss-js/core — index.ts (package entry)
 *
 * Usage:
 *   import { Emboss, todayMarker, tooltips, dependencyArrows } from '@emboss-js/core'
 *
 * Organize, the paid extensions, is a separate package: https://getemboss.io/pricing
 */

export { Emboss } from './core/index'
export type { EmbossConfig } from './core/index'
export type {
  Row,
  RowInput,
  RowType,
  EmbossState,
  Scale,
  EmbossExtension,
  EmbossInstance,
  EmbossEvents,
  RowUpdate,
  SidebarRenderer,
  BarRenderer,
  HeaderRenderer,
  LevelsConfig, BrandConfig, LinksConfig,
  LevelInfo,
  LevelLook,
  BarLook,
} from './core/types'

// Free extensions — named exports
export { todayMarker, tooltips, dependencyArrows, drawDependencies } from './extensions/free/index'

// For extensions
export { rowHeight } from './core/state'
export { endToStart } from './extensions/free/dependency-arrows'
export { addDays } from './core/dates'
