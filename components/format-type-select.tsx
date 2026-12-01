'use client'

import { useState, useEffect } from 'react'
import { Check, ChevronsUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { supabaseClient } from '@/lib/supabase/client'

interface FormatType {
  id: number
  name: string
  description?: string
}

interface FormatTypeSelectProps {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  disabled?: boolean
  /**
   * Provide the full option list and the selected option's label to keep this
   * component fully reusable. When both are omitted the component fetches from
   * the database so it still works when rendered without a container.
   */
  options?: FormatType[]
  selectedName?: string
}

export function FormatTypeSelect({
  value,
  onChange,
  placeholder = 'Select format type',
  disabled = false,
  options: optionsProp,
  selectedName: selectedNameProp,
}: FormatTypeSelectProps) {
  const [open, setOpen] = useState(false)
  const [formatTypes, setFormatTypes] = useState<FormatType[]>([])
  const [loading, setLoading] = useState(true)

  // When options are passed in, render them directly and skip the fetch so the
  // component is fully prop-driven and reusable in any context.
  const isControlled = Boolean(optionsProp)
  const resolvedFormatTypes = isControlled ? optionsProp! : formatTypes
  const resolvedSelectedName =
    selectedNameProp ?? (resolvedFormatTypes.find((ft) => ft.id === value)?.name ?? null)

  // Fetch format types from the database (only when not driven by props)
  useEffect(() => {
    if (isControlled) return
    async function fetchFormatTypes() {
      try {
        setLoading(true)
        const { data, error } = await supabaseClient.from('format_types').select('*').order('name')

        if (error) {
          console.error('Error fetching format types:', error)
          return
        }

        setFormatTypes(data as FormatType[])
      } catch (error) {
        console.error('Error in fetchFormatTypes:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchFormatTypes()
  }, [isControlled])

  // The selected option's label is derived from the option list, so no
  // separate fetch is needed when props are supplied.
  const displayValue = resolvedSelectedName ?? placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled}
        >
          {displayValue}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search format type..." />
          <CommandList>
            <CommandEmpty>No format type found.</CommandEmpty>
            <CommandGroup className="max-h-64 overflow-y-auto">
              {resolvedFormatTypes.map((formatType) => (
                <CommandItem
                  key={formatType.id}
                  value={formatType.name}
                  onSelect={() => {
                    onChange(formatType.id)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      value === formatType.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {formatType.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
