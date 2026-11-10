import { useState } from 'react';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useForm } from '@mantine/form';
import { useMutation } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import type { UtilizatorDto } from '@vetcare/shared';
import { resetPassword } from '../../api/utilizatori';
import { NewPasswordFields } from '../../components/PasswordFields';
import { DirtyCloseModal } from '../../components/ConfirmAction';
import { useDirtyGuard } from '../../components/FormDrawer';
import { applyFormErrors } from '../../utils/errors';
import { validateConfirmation, validatePassword } from '../../utils/validation';

export function ResetPasswordModal({
  user,
  onClose,
}: {
  user: UtilizatorDto;
  onClose: () => void;
}) {
  const [discard, setDiscard] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const form = useForm({
    initialValues: { parolaNoua: '', confirmare: '' },
    validate: {
      parolaNoua: validatePassword,
      confirmare: (value, values) => validateConfirmation(value, values.parolaNoua),
    },
  });
  const mutation = useMutation({
    mutationFn: () => resetPassword(user.id, form.values.parolaNoua),
    onSuccess: () => {
      notifications.show({ color: 'teal', message: 'Parola a fost resetată.' });
      onClose();
    },
    onError: (error) => {
      setConfirm(false);
      applyFormErrors(form, error);
    },
  });
  const guard = useDirtyGuard(form.isDirty());
  const close = () => {
    if (!mutation.isPending) {
      if (form.isDirty()) setDiscard(true);
      else onClose();
    }
  };
  return (
    <>
      <Modal
        opened
        onClose={close}
        title="Resetează parola"
        centered
        closeOnClickOutside={!mutation.isPending}
        closeOnEscape={!mutation.isPending}
        withCloseButton={!mutation.isPending}
      >
        <form noValidate onSubmit={form.onSubmit(() => setConfirm(true))}>
          <Stack>
            <Text>Cont: {user.numeComplet}</Text>
            <NewPasswordFields form={form} disabled={mutation.isPending} />
            <Group justify="end">
              <Button variant="default" onClick={close} disabled={mutation.isPending}>
                Anulează
              </Button>
              <Button type="submit" loading={mutation.isPending}>
                Resetează parola
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>
      <Modal
        opened={confirm}
        onClose={() => {
          if (!mutation.isPending) setConfirm(false);
        }}
        title="Confirmă resetarea parolei"
        centered
        withCloseButton={!mutation.isPending}
        closeOnClickOutside={!mutation.isPending}
        closeOnEscape={!mutation.isPending}
      >
        <Text>
          Resetați parola contului {user.numeComplet}? Parola anterioară nu va mai putea fi
          folosită.
        </Text>
        <Group justify="end" mt="md">
          <Button variant="default" disabled={mutation.isPending} onClick={() => setConfirm(false)}>
            Anulează
          </Button>
          <Button color="red" loading={mutation.isPending} onClick={() => mutation.mutate()}>
            Confirmă resetarea
          </Button>
        </Group>
      </Modal>
      <DirtyCloseModal opened={discard} onCancel={() => setDiscard(false)} onConfirm={onClose} />
      {guard}
    </>
  );
}
