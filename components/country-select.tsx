'use client'

import { useState } from 'react'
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
import { useQuery } from 'convex/react'
import { api } from '@/convex/_generated/api'

interface CountrySelectProps {
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
  disabled?: boolean
}

export function CountrySelect({
  value,
  onChange,
  placeholder = 'Select country',
  disabled = false,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false)
  const convCountries = useQuery(api.queries.admin.listCountries) ?? []
  // Map Convex _id (string) to numeric index for backward compatibility with callers
  // that expect country id as number
  const countries: Array<{ id: number; name: string; code: string }> = (convCountries as any[])?.map((c, idx) => ({
    id: idx + 1,
    name: c.name,
    code: c.code,
  })) ?? []
  const loading = !convCountries

  // Find selected country by matching ID
  const selectedCountry = value ? countries.find(c => c.id === value) : null
  const displayValue = selectedCountry?.name ?? placeholder

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full justify-between"
          disabled={disabled || loading}
        >
          {displayValue}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-full p-0">
        <Command>
          <CommandInput placeholder="Search country..." />
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            <CommandGroup className="max-h-64 overflow-y-auto">
              {countries.map((country) => (
                <CommandItem
                  key={country.id}
                  value={country.name}
                  onSelect={() => {
                    onChange(country.id)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      'mr-2 h-4 w-4',
                      value === country.id ? 'opacity-100' : 'opacity-0'
                    )}
                  />
                  {country.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
