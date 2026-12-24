'use client'

import { Button } from '@santi020k/lumen-react/components/button'
import { useDropdownMenu } from '@santi020k/lumen-react/hooks'
import { Download, Ellipsis, Move, Pencil, RotateCcw, Star, Trash2 } from 'lucide-react'
import type { KeyboardEvent } from 'react'

import type { Entry } from '../lib/files'

export type ItemAction = 'delete' | 'download' | 'move' | 'rename' | 'restore' | 'star' | 'trash'

interface Props {
  entry: Entry
  inTrash: boolean
  onAction: (action: ItemAction, entry: Entry, trigger: HTMLElement) => void
}

function itemActions(entry: Entry, inTrash: boolean) {
  if (inTrash) {
    return [
      { id: 'restore', label: 'Restore', icon: RotateCcw },
      { id: 'delete', label: 'Delete permanently', icon: Trash2 }
    ] as const
  }
  return [
    ...(entry.kind === 'file' ? [{ id: 'download', label: 'Download', icon: Download } as const] : []),
    { id: 'rename', label: 'Rename', icon: Pencil },
    { id: 'move', label: 'Move', icon: Move },
    { id: 'star', label: entry.starred ? 'Remove star' : 'Star', icon: Star },
    { id: 'trash', label: 'Move to Trash', icon: Trash2 }
  ] as const
}

export default function ItemMenu({ entry, inTrash, onAction }: Props) {
  const menu = useDropdownMenu({ placement: 'bottom-end', offset: 4 })
  const label = `Actions for ${entry.name}`

  // Lumen's handler focuses the first action again a moment after the menu opens, which undoes a quick arrow
  // key. Enter and Space click the button by themselves, and the menu then focuses its first action once.
  function handleTriggerKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      menu.setOpen(true)
      menu.panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    } else if (event.key !== 'Enter' && event.key !== ' ') {
      menu.triggerProps.onKeyDown?.(event)
    }
  }

  return (
    <div {...menu.rootProps} className="ui-menu item-actions" data-ui-dropdown-menu>
      <Button
        {...menu.triggerProps}
        variant="ghost"
        size="icon"
        className="icon-button"
        aria-label={label}
        onKeyDown={handleTriggerKey}
      >
        <Ellipsis size={20} aria-hidden />
      </Button>
      <div
        {...menu.panelProps}
        role="menu"
        aria-label={label}
        // Safari moves the focus from a pressed button to <main>, which would close the menu before the click.
        onMouseDown={event => event.preventDefault()}
      >
        {menu.open &&
          itemActions(entry, inTrash).map(({ id, label: name, icon: ActionIcon }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              className={id === 'trash' || id === 'delete' ? 'ui-menu__item danger-text' : 'ui-menu__item'}
              onClick={() => {
                const trigger = menu.triggerRef.current
                menu.close()
                // The menu holds the focus and is about to disappear.
                trigger?.focus()
                if (trigger) onAction(id, entry, trigger)
              }}
            >
              <ActionIcon size={16} aria-hidden />
              {name}
            </button>
          ))}
      </div>
    </div>
  )
}
