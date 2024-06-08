import Image from 'next/image';
import Link from 'next/link';

export default function Home() {
  return (
    <div className='flex flex-col min-h-[100dvh]'>
      <header className='px-4 lg:px-6 h-14 flex items-center border-b border-gray-200 dark:border-gray-800'>
        <Link
          href='#'
          className='flex items-center justify-center'
          prefetch={false}>
          <GithubIcon className='h-6 w-6' />
          <span className='sr-only'>Poker Tournament Manager</span>
        </Link>
        <nav className='ml-auto flex gap-4 sm:gap-6'>
          <Link
            href='#'
            className='text-sm font-medium hover:underline underline-offset-4'
            prefetch={false}>
            Tournament Manager
          </Link>
          <Link
            href='#'
            className='text-sm font-medium hover:underline underline-offset-4'
            prefetch={false}>
            Equity Calculator
          </Link>
          <Link
            href='#'
            className='text-sm font-medium hover:underline underline-offset-4'
            prefetch={false}>
            Hand Tracker
          </Link>
          <Link
            href='#'
            className='text-sm font-medium hover:underline underline-offset-4'
            prefetch={false}>
            Contribute
          </Link>
        </nav>
        <div className='ml-6 flex gap-2'>
          <Link
            href='/sign-in'
            className='inline-flex h-9 items-center justify-center rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-gray-50 shadow transition-colors hover:bg-gray-900/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-50/90 dark:focus-visible:ring-gray-300'
            prefetch={false}>
            Sign In
          </Link>
          <Link
            href='/sign-up'
            className='inline-flex h-9 items-center justify-center rounded-md border  border-gray-200 bg-white px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50 dark:border-gray-800 dark:bg-gray-950 dark:hover:bg-gray-800 dark:hover:text-gray-50 dark:focus-visible:ring-gray-300'
            prefetch={false}>
            Sign Up
          </Link>
        </div>
      </header>
      <main className='flex-1'>
        <section className='w-full pt-12 md:pt-24 lg:pt-32'>
          <div className='container space-y-10 xl:space-y-16 px-4 md:px-6'>
            <div className='grid gap-4 md:grid-cols-2 md:gap-16'>
              <div>
                <h1 className='lg:leading-tighter text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl xl:text-[3.4rem] 2xl:text-[3.75rem]'>
                  Open Source Poker Tournament Manager
                </h1>
                <p className='mx-auto max-w-[700px] text-gray-500 md:text-xl dark:text-gray-400'>
                  Streamline your poker tournament management with our
                  open-source solution. Track player standings, manage payouts,
                  and more. Contribute to the project and help improve the
                  experience for all.
                </p>
              </div>
              <div className='flex flex-col items-start space-y-4'>
                <div className='inline-block rounded-lg bg-gray-100 px-3 py-1 text-sm dark:bg-gray-800'>
                  Key Features
                </div>
                <ul className='space-y-2 text-gray-500 dark:text-gray-400'>
                  <li className='flex items-center gap-2'>
                    <CheckIcon className='h-4 w-4 text-gray-900 dark:text-gray-50' />
                    Tournament Management
                  </li>
                  <li className='flex items-center gap-2'>
                    <CheckIcon className='h-4 w-4 text-gray-900 dark:text-gray-50' />
                    Equity Calculator
                  </li>
                  <li className='flex items-center gap-2'>
                    <CheckIcon className='h-4 w-4 text-gray-900 dark:text-gray-50' />
                    Hand Tracking
                  </li>
                  <li className='flex items-center gap-2'>
                    <CheckIcon className='h-4 w-4 text-gray-900 dark:text-gray-50' />
                    Player Leaderboards
                  </li>
                </ul>
                <div className='space-x-4'>
                  <Link
                    href='#'
                    className='inline-flex h-9 items-center justify-center rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-gray-50 shadow transition-colors hover:bg-gray-900/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50 dark:bg-gray-50 dark:text-gray-900 dark:hover:bg-gray-50/90 dark:focus-visible:ring-gray-300'
                    prefetch={false}>
                    Get Started
                  </Link>
                  <Link
                    href='#'
                    className='inline-flex h-9 items-center justify-center rounded-md border border-gray-200 bg-white px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-gray-950 disabled:pointer-events-none disabled:opacity-50 dark:border-gray-800 dark:bg-gray-950 dark:hover:bg-gray-800 dark:hover:text-gray-50 dark:focus-visible:ring-gray-300'
                    prefetch={false}>
                    Contribute
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className='flex flex-col gap-2 sm:flex-row py-6 w-full shrink-0 items-center px-4 md:px-6 border-t'>
        <p className='text-xs text-gray-500 dark:text-gray-400'>
          &copy; 2024 Poker Tournament Manager. Licensed under the MIT License.
        </p>
        <nav className='sm:ml-auto flex gap-4 sm:gap-6'>
          <Link
            href='#'
            className='text-xs hover:underline underline-offset-4'
            prefetch={false}>
            GitHub
          </Link>
          <Link
            href='#'
            className='text-xs hover:underline underline-offset-4'
            prefetch={false}>
            Documentation
          </Link>
          <Link
            href='#'
            className='text-xs hover:underline underline-offset-4'
            prefetch={false}>
            Community
          </Link>
        </nav>
      </footer>
    </div>
  );
}

function CheckIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns='http://www.w3.org/2000/svg'
      width='24'
      height='24'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'>
      <path d='M20 6 9 17l-5-5' />
    </svg>
  );
}

function GithubIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns='http://www.w3.org/2000/svg'
      width='24'
      height='24'
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth='2'
      strokeLinecap='round'
      strokeLinejoin='round'>
      <path d='M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4' />
      <path d='M9 18c-4.51 2-5-2-7-2' />
    </svg>
  );
}
