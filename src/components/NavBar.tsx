'use client';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import { signOut } from '@/app/actions/auth';

export default function NavBar({ isLoggedIn }: { isLoggedIn: boolean }) {
  return (
    <NavigationMenu className='flex-end'>
      <NavigationMenuList className='gap-6 sm:gap-4'>
        <NavigationMenuItem>
          <Link href='#'>
            <NavigationMenuLink className={navigationMenuTriggerStyle()}>
              Tournament Manager
            </NavigationMenuLink>
          </Link>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <Link href='#'>
            <NavigationMenuLink className={navigationMenuTriggerStyle()}>
              Equity Calculator
            </NavigationMenuLink>
          </Link>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <Link href='#'>
            <NavigationMenuLink className={navigationMenuTriggerStyle()}>
              Hand Tracker
            </NavigationMenuLink>
          </Link>
        </NavigationMenuItem>
        {isLoggedIn ? (
          <>
            <NavigationMenuItem>
              <Link href='#'>
                <NavigationMenuLink className={navigationMenuTriggerStyle()}>
                  My account
                </NavigationMenuLink>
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
              <Link href='/auth/sign-up'>
                <NavigationMenuLink className={navigationMenuTriggerStyle()}>
                  Sign Up
                </NavigationMenuLink>
              </Link>
            </NavigationMenuItem>
          </>
        )}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
