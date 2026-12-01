export const dynamic = 'force-dynamic'

import Link from 'next/link'
import Image from 'next/image'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getRecentBooks, getRecentAuthors, getRecentPublishers } from './actions/data'
import { BookOpen, User, Building } from 'lucide-react'
import FeaturedEvents from '@/components/featured-events'
import { cn } from '@/lib/utils'

async function RecentBooks() {
  const books = await getRecentBooks(6)

  return (
    <div className={cn('home-page__recent-books', 'space-y-6')}>
      <div
        className={cn(
          'home-page__books-grid',
          'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4'
        )}
      >
        {books.length > 0 ? (
          books.map((book, index) => (
            <Link href={`/books/${book.id}`} key={book.id} className="block">
              <Card className="overflow-hidden h-full transition-transform hover:scale-105">
                {/* Image container with 2:3 aspect ratio */}
                <div className="relative w-full" style={{ aspectRatio: '2/3' }}>
                  {book.cover_image_url ? (
                    <Image
                      src={book.cover_image_url || '/placeholder.svg'}
                      alt={book.title}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 16vw"
                      loading={index === 0 ? 'eager' : 'lazy'}
                      priority={index === 0}
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <BookOpen className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="p-3 text-center">
                  <h3 className="font-medium text-sm line-clamp-1">{book.title}</h3>
                </div>
              </Card>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <p className="text-muted-foreground">No books found in the database.</p>
          </div>
        )}
      </div>
      <div className={cn('home-page__books-view-all', 'text-center')}>
        <Button asChild>
          <Link href="/books">View All Books</Link>
        </Button>
      </div>
    </div>
  )
}

async function RecentAuthors() {
  const authors = await getRecentAuthors(6)

  return (
    <div className={cn('home-page__recent-authors', 'space-y-6')}>
      <div
        className={cn(
          'home-page__authors-grid',
          'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4'
        )}
      >
        {authors.length > 0 ? (
          authors.map((author) => (
            <Link href={`/authors/${author.id}`} key={author.id} className="block">
              <Card className="overflow-hidden h-full transition-transform hover:scale-105">
                <div className="relative aspect-square w-full">
                  {author.author_image?.url ? (
                    <Image
                      src={author.author_image.url}
                      alt={author.author_image.alt_text || author.name}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 16vw"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <User className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="p-3 text-center">
                  <h3 className="font-medium text-sm line-clamp-1">{author.name}</h3>
                </div>
              </Card>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <p className="text-muted-foreground">No authors found in the database.</p>
          </div>
        )}
      </div>
      <div className={cn('home-page__authors-view-all', 'text-center')}>
        <Button asChild>
          <Link href="/authors">View All Authors</Link>
        </Button>
      </div>
    </div>
  )
}

async function RecentPublishers() {
  const publishers = await getRecentPublishers(6)

  return (
    <div className={cn('home-page__recent-publishers', 'space-y-6')}>
      <div
        className={cn(
          'home-page__publishers-grid',
          'grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4'
        )}
      >
        {publishers.length > 0 ? (
          publishers.map((publisher) => (
            <Link href={`/publishers/${publisher.id}`} key={publisher.id} className="block">
              <Card className="overflow-hidden h-full transition-transform hover:scale-105">
                <div className="relative w-full" style={{ aspectRatio: '1/1' }}>
                  {publisher.publisher_image?.url ? (
                    <Image
                      src={publisher.publisher_image.url}
                      alt={publisher.name || 'Publisher'}
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, (max-width: 1024px) 33vw, 16vw"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted flex items-center justify-center">
                      <Building className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="p-3 text-center">
                  <h3 className="font-medium text-sm line-clamp-1">
                    {publisher.name || 'Unknown Publisher'}
                  </h3>
                </div>
              </Card>
            </Link>
          ))
        ) : (
          <div className="col-span-full text-center py-12">
            <p className="text-muted-foreground">No publishers found in the database.</p>
          </div>
        )}
      </div>
      <div className={cn('home-page__publishers-view-all', 'text-center')}>
        <Button asChild>
          <Link href="/publishers">View All Publishers</Link>
        </Button>
      </div>
    </div>
  )
}

export default function Home() {
  return (
    <div className={cn('home-page', 'space-y-8')}>
      <div className={cn('home-page__navigation-buttons', 'flex justify-center gap-4')}>
        <Button asChild size="lg">
          <Link href="/books">
            <BookOpen className="mr-2 h-5 w-5" />
            All Books
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/authors">
            <User className="mr-2 h-5 w-5" />
            All Authors
          </Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/publishers">
            <Building className="mr-2 h-5 w-5" />
            All Publishers
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="books" className={cn('home-page__content-tabs', 'w-full')}>
        <TabsList className={cn('home-page__tabs-list', 'grid w-full grid-cols-3')}>
          <TabsTrigger value="books">Books</TabsTrigger>
          <TabsTrigger value="authors">Authors</TabsTrigger>
          <TabsTrigger value="publishers">Publishers</TabsTrigger>
        </TabsList>

        <TabsContent value="books" className={cn('home-page__books-tab', 'mt-6')}>
          <RecentBooks />
        </TabsContent>

        <TabsContent value="authors" className={cn('home-page__authors-tab', 'mt-6')}>
          <RecentAuthors />
        </TabsContent>

        <TabsContent value="publishers" className={cn('home-page__publishers-tab', 'mt-6')}>
          <RecentPublishers />
        </TabsContent>
      </Tabs>

      {/* Featured Events Section */}
      <div className={cn('home-page__featured-events-section', '-mx-4 -mb-8')}>
        <FeaturedEvents />
      </div>
    </div>
  )
}
