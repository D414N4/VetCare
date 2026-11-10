import { useEffect, useState, type ReactNode } from 'react';
import { Drawer } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { useBlocker } from 'react-router';
import { DirtyCloseModal } from './ConfirmAction';
import { BEFORE_LOGOUT_EVENT } from '../auth/session';

export function useDirtyGuard(dirty: boolean) {
  const blocker = useBlocker(dirty);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const beforeLogout = (event: Event) => event.preventDefault();
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener(BEFORE_LOGOUT_EVENT, beforeLogout);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener(BEFORE_LOGOUT_EVENT, beforeLogout);
    };
  }, [dirty]);
  return (
    <DirtyCloseModal
      opened={blocker.state === 'blocked'}
      onCancel={() => blocker.reset?.()}
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
export interface FormDrawerProps {
  opened: boolean;
  onClose: () => void;
  title: string;
  dirty?: boolean;
  loading?: boolean;
  children: ReactNode;
}
export function FormDrawer({
  opened,
  onClose,
  title,
  dirty = false,
  loading = false,
  children,
}: FormDrawerProps) {
  const mobile = useMediaQuery('(max-width: 48em)');
  const [confirm, setConfirm] = useState(false);
  const guard = useDirtyGuard(opened && dirty);
  const close = () => {
    if (!loading) {
      if (dirty) setConfirm(true);
      else onClose();
    }
  };
  return (
    <>
      <Drawer
        opened={opened}
        onClose={close}
        title={title}
        position="right"
        size={mobile ? '100%' : 480}
        closeOnEscape={!loading}
        closeOnClickOutside={!loading}
        withCloseButton={!loading}
      >
        {children}
      </Drawer>
      <DirtyCloseModal
        opened={confirm}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          onClose();
        }}
      />
      {guard}
    </>
  );
}
