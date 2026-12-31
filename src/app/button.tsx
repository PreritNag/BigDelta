import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
export function Button({
  asChild = false,
  className = "",
  ...props
}: ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={"btn " + className} {...props} />;
}
