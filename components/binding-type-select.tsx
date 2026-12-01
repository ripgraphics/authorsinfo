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

interface BindingType {
  id: number
  name: string
  description?: string
}

interface BindingTypeSelectProps {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  disabled?: boolean
  /**
   * Provide the full option list and the selected option's label to keep this
   * component fully reusable. When both are omitted the component fetches from
   * the database so it still works when rendered without a container.
   */
  options?: BindingType[]
  selectedName?: string
}

export function BindingTypeSelect({
  value,
  onChange,
  placeholder = 'Select binding type',
  disabled = false,
  options: optionsProp,
  selectedName: selectedNameProp,
}: BindingTypeSelectProps) {
  const [open, setOpen] = useState(false)
  const [bindingTypes, setBindingTypes] = useState<BindingType[]>([])
  const [loading, setLoading] = useState(true)

  // When options are passed in, render them directly and skip the fetch so the
  // component is fully prop-driven and reusable in any context.
  const isControlled = Boolean(optionsProp)
  const resolvedBindingTypes = isControlled ? optionsProp! : bindingTypes
  const resolvedSelectedName =
    selectedNameProp ??
    (resolvedBindingTypes.find((bt) => bt.id === value)?.name ?? null)

  // Fetch binding types from the database (only when not driven by props)
  useEffect(() => {
    if (isControlled) return
    async function fetchBindingTypes() {
      try {
        setLoading(true)
        const { data, error } = await supabaseClient.from('binding_types').select('*').order('name')

        if (error) {
          console.error('Error fetching binding types:', error)
          return
        }

        setBindingTypes(data as BindingType[])
      } catch (error) {
        console.error('Error in fetchBindingTypes:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchBindingTypes()
  }, [isControlled])

  // Fetch the selected binding type when value changes (only when not driven by props)
  useEffect(() => {
    if (isControlled) return
    // The selected option's name is derived from the option list, so no
    // separate fetch is needed. Kept as a hook for symmetry with the format
    // variant and to allow future enrichment.
  }, [value, isControlled])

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
          <CommandInput placeholder="Search binding type..." />
          <CommandList>
            <CommandEmpty>No binding type found.</CommandEmpty>
            <CommandGroup className="max-h-64 overflow-y-auto">
              {resolvedBindingTypes.map((bindingType) => (
                <CommandItem
                  key={bindingType.id}
                  value={bindingType.name}
                  onSelect={() => {
                    onChange(bindingType.id)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      value === bindingType.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {bindingType.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
