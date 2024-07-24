'use client';
import Link from 'next/link';

import { signOut } from '@/actions/auth';
import { Button } from '@/components/ui/button';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';

export default function NavBar({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <NavigationMenu className='flex-end'>
      <NavigationMenuList className='gap-6 sm:gap-4'>
        <NavigationMenuItem>
          <Link href='/tournaments' className={navigationMenuTriggerStyle()}>
            Tournaments
          </Link>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <Link href='#' className={navigationMenuTriggerStyle()}>
            Equity Calculator
          </Link>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <Link href='#' className={navigationMenuTriggerStyle()}>
            Hand Tracker
          </Link>
        </NavigationMenuItem>
        {isLoggedIn ? (
          <>
            <NavigationMenuItem>
              <Link href='#' className={navigationMenuTriggerStyle()}>
                My account
              </Link>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <Button variant='ghost' onClick={() => signOut()}>
                Sign Out
              </Button>
            </NavigationMenuItem>
          </>
        ) : (
          <>
            <NavigationMenuItem>
              <Link href='/auth/sign-in'>
                <Button>Sign In</Button>
              </Link>
            </NavigationMenuItem>
            <NavigationMenuItem>
              <Link href='/auth/sign-up'>Sign Up</Link>
            </NavigationMenuItem>
          </>
        )}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
