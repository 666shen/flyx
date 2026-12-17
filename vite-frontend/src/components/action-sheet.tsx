import {
  Modal,
  ModalBody,
  ModalContent,
  ModalHeader,
} from "@/shadcn-bridge/heroui/modal";

const modalBase = "!w-[calc(100%-32px)] !mx-auto sm:!w-full overflow-hidden";

export interface SheetAction {
  key: string;
  label: string;
  /** Only "danger" changes how the action looks (red, listed last). */
  color?: "primary" | "secondary" | "success" | "warning" | "danger";
  disabled?: boolean;
  onPress: () => void;
}

/** A small menu of actions for one item, opened by tapping it. */
export function ActionSheet({
  isOpen,
  title,
  subtitle,
  children,
  actions,
  onClose,
}: {
  isOpen: boolean;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
  actions: SheetAction[];
  onClose: () => void;
}) {
  // Destructive actions go last so they are not hit by accident.
  const ordered = [
    ...actions.filter((a) => a.color !== "danger"),
    ...actions.filter((a) => a.color === "danger"),
  ];

  return (
    <Modal
      classNames={{ base: modalBase }}
      isOpen={isOpen}
      placement="center"
      size="sm"
      onOpenChange={(open) => !open && onClose()}
    >
      <ModalContent>
        <ModalHeader closable className="flex flex-col gap-0.5">
          <h2 className="break-all text-[15px] font-semibold">{title}</h2>
          {subtitle && (
            <div className="text-xs font-normal text-default-400">
              {subtitle}
            </div>
          )}
        </ModalHeader>
        <ModalBody className="pb-0">
          {children}
          <div
            className={`grid gap-1.5 border-t border-divider pt-3 ${
              // Four or fewer fit on one row even on a phone.
              ordered.length <= 4 ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-4"
            }`}
          >
            {ordered.map((a) => (
              <button
                key={a.key}
                className={`h-8 min-w-0 whitespace-nowrap rounded-lg border border-border bg-content1 px-1.5 text-xs font-medium transition-colors hover:border-primary/45 hover:bg-surface-subtle disabled:pointer-events-none disabled:opacity-40 ${
                  a.color === "danger"
                    ? "border-danger/30 text-danger hover:border-danger/50 hover:bg-danger-50"
                    : "text-foreground"
                }`}
                disabled={a.disabled}
                type="button"
                onClick={() => {
                  onClose();
                  a.onPress();
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}
