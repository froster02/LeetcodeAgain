"use client";

import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemePicker } from "@/components/ThemePicker";

export interface NavUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function Navbar({ user, signInLink = true }: { user?: NavUser; signInLink?: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="page flex h-16 items-center justify-between gap-2">
        <Link href={user ? "/dashboard" : "/"} className="rounded-sm text-xl font-bold tracking-tight">
          LeetcodeAgain
        </Link>
        <div className="-mr-2 flex items-center sm:gap-1">
          <ThemePicker />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account"
                className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg hover:bg-muted aria-expanded:bg-muted"
              >
                <Avatar className="size-8">
                  {user.image && <AvatarImage src={user.image} alt="" />}
                  <AvatarFallback className="bg-primary text-base font-bold text-primary-foreground">
                    {(user.name || user.email || "U").charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <p className="px-2.5 py-2 text-sm break-words text-muted-foreground">
                  Signed in as {user.email ?? user.name}
                </p>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/dashboard" />}>Dashboard</DropdownMenuItem>
                <DropdownMenuItem render={<Link href="/settings" />}>Settings</DropdownMenuItem>
                <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/" })}>Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : signInLink && (
            <Link href="/auth/signin" className="inline-flex h-11 items-center rounded-lg px-3 font-semibold hover:bg-muted">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
