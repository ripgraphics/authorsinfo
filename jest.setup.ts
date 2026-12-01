import React from 'react'

if (!process.env.SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_URL) {
	process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321'
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
	process.env.SUPABASE_SERVICE_ROLE_KEY = 'jest-placeholder-service-role-key'
}

import '@testing-library/jest-dom'

// Mock @convex-dev/auth/react (ESM-only package that Jest can't load as CJS)
jest.mock('@convex-dev/auth/react', () => ({
  ConvexAuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuthActions: () => ({
    setSession: jest.fn(),
    signOut: jest.fn(),
  }),
  useAuthToken: () => null,
}))

// Mock convex/react for useMutation and fetchQuery
jest.mock('convex/react', () => ({
  useMutation: jest.fn((mutationFn) => mutationFn),
  useQuery: jest.fn(() => undefined),
  fetchQuery: jest.fn(() => Promise.resolve([])),
  ConvexProvider: ({ children }: { children: React.ReactNode }) => children,
  ConvexProviderWithAuth: ({ children }: { children: React.ReactNode }) => children,
}))
