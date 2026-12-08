import { Array, pipe } from "effect";
import type { ReactNode } from "react";

import { CategoryHeading } from "#/features/home/client/category-heading";
import { rowKey } from "#/features/home/client/sidebar-categories";
import type { SidebarCategory } from "#/features/home/client/sidebar-categories";
import { SidebarItem } from "#/features/home/client/sidebar-item";

export const SidebarGroup = ({ category }: Readonly<{ category: SidebarCategory }>): ReactNode => {
  if (category.state === "collapsed") {
    return <CategoryHeading name={category.name} state={category.state} />;
  }
  return (
    <div className="grid gap-0.5">
      <CategoryHeading name={category.name} state={category.state} />
      <ul className="grid gap-0.5">
        {pipe(
          category.rows,
          Array.map((row) => <SidebarItem key={rowKey(row)} row={row} />),
        )}
      </ul>
    </div>
  );
};
