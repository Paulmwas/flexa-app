/**
 * Settings card: "Back up my progress" (BUILD_PROMPT phase 5). Opt-in, email code, no password.
 * Every failure says what happened and that the workouts on the phone are safe.
 */
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { strings } from '@/content/strings.en';
import { shortDate } from '@/features/progress/dates';
import { localToday } from '@/services/clock';
import { confirmCode, deleteServerAccount, requestCode, signOutServer, SYNC_URL, SyncError } from '@/services/syncApi';
import { clearSyncAccount, getLastSyncAt, getSyncAccount, saveSyncAccount } from '@/services/syncAccount';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Sheet } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { fonts, radius, space, touch, type } from '@/ui/tokens';

import { backupNow } from './useBackup';

const b = strings.backup;

type Busy = null | 'send' | 'confirm' | 'backup' | 'delete';

function errorText(e: unknown): string {
  return e instanceof SyncError ? b.errors[e.kind] : b.errors.server;
}

function when(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const day = localToday(d);
  return day === localToday() ? time : `${shortDate(day)}, ${time}`;
}

export function BackupCard() {
  const { colors } = useTheme();
  const data = useAppData();
  const [account, setAccount] = useState(getSyncAccount);
  const [lastSync, setLastSync] = useState(getLastSyncAt);
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<Busy>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const inputStyle = [styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.bg }];

  const run = async (kind: Busy, fn: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
      if (e instanceof SyncError && e.kind === 'signed_out') setAccount(null);
    } finally {
      setBusy(null);
    }
  };

  const syncNow = () =>
    run('backup', async () => {
      const summary = await backupNow();
      setLastSync(getLastSyncAt());
      if (summary && summary.changedHere > 0) data.refresh();
      setMessage(b.upToDate);
    });

  const send = () =>
    run('send', async () => {
      const clean = email.trim().toLowerCase();
      if (!clean.includes('@')) throw new SyncError('bad_email');
      setPending(await requestCode(clean));
      setEmail(clean);
    });

  const confirm = () =>
    run('confirm', async () => {
      if (!pending) return;
      const token = await confirmCode(pending, code);
      saveSyncAccount(email, token);
      setAccount({ email, token });
      setPending(null);
      setCode('');
      // First round right away: sends what's on this phone, fetches what's on the server.
      const summary = await backupNow();
      setLastSync(getLastSyncAt());
      if (summary && summary.changedHere > 0) data.refresh();
      setMessage(b.upToDate);
    });

  const signOut = () => {
    if (account) signOutServer(account.token).catch(() => {});
    clearSyncAccount();
    setAccount(null);
    setLastSync(null);
    setMessage(null);
    setError(null);
  };

  const deleteAccount = () =>
    run('delete', async () => {
      if (!account) return;
      await deleteServerAccount(account.token);
      clearSyncAccount();
      setAccount(null);
      setLastSync(null);
      setDeleteOpen(false);
      setMessage(b.deleted);
    });

  if (!SYNC_URL) {
    return (
      <Card>
        <AppText variant="headline">{b.heading}</AppText>
        <AppText muted>{b.notSetUp}</AppText>
      </Card>
    );
  }

  return (
    <Card>
      <AppText variant="headline">{b.heading}</AppText>
      {!account ? (
        <>
          <AppText muted>{b.intro}</AppText>
          <AppText variant="label">{b.never}</AppText>
          {!pending ? (
            <>
              <AppText variant="label" muted nativeID="backup-email-label">
                {b.emailLabel}
              </AppText>
              <TextInput
                value={email}
                onChangeText={setEmail}
                style={inputStyle}
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                accessibilityLabelledBy="backup-email-label"
                accessibilityLabel={b.emailLabel}
                onSubmitEditing={send}
                testID="backup-email"
              />
              <Button label={busy === 'send' ? b.sending : b.sendCode} variant="secondary" onPress={send} disabled={!!busy} testID="backup-send" />
            </>
          ) : (
            <>
              <AppText>{b.codeSent(email)}</AppText>
              <AppText variant="label" muted nativeID="backup-code-label">
                {b.codeLabel}
              </AppText>
              <TextInput
                value={code}
                onChangeText={setCode}
                style={[inputStyle, styles.code]}
                autoCapitalize="characters"
                autoCorrect={false}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={12}
                accessibilityLabelledBy="backup-code-label"
                accessibilityLabel={b.codeLabel}
                onSubmitEditing={confirm}
                testID="backup-code"
              />
              <Button label={busy === 'confirm' ? b.confirming : b.confirm} variant="secondary" onPress={confirm} disabled={!!busy || code.trim().length < 6} testID="backup-confirm" />
              <Button
                label={b.differentEmail}
                variant="quiet"
                onPress={() => {
                  setPending(null);
                  setCode('');
                  setError(null);
                }}
              />
            </>
          )}
        </>
      ) : (
        <>
          <AppText>{b.signedInAs(account.email)}</AppText>
          <AppText variant="label" muted>
            {lastSync ? b.lastBackup(when(lastSync) ?? '') : b.notYet}
          </AppText>
          <Button label={busy === 'backup' ? b.backingUp : b.backupNow} variant="secondary" icon="sync" onPress={syncNow} disabled={!!busy} testID="backup-now" />
          <AppText variant="caption" muted>
            {b.signOutNote}
          </AppText>
          <View style={styles.pair}>
            <View style={styles.cell}>
              <Button label={b.signOut} variant="quiet" onPress={signOut} />
            </View>
            <View style={styles.cell}>
              <Button label={b.deleteAccount} variant="quiet" onPress={() => setDeleteOpen(true)} testID="backup-delete" />
            </View>
          </View>
        </>
      )}
      {message ? (
        <AppText variant="label" color={colors.success} accessibilityLiveRegion="polite">
          {message}
        </AppText>
      ) : null}
      {error ? (
        <AppText variant="label" color={colors.warning} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <AppText variant="caption" muted>
        {b.webDelete(SYNC_URL)}
      </AppText>

      <Sheet visible={deleteOpen} title={b.deleteTitle} onClose={() => setDeleteOpen(false)}>
        <AppText muted>{b.deleteBody}</AppText>
        <Button label={strings.common.cancel} variant="secondary" onPress={() => setDeleteOpen(false)} />
        <Button label={b.deleteConfirm} variant="danger" onPress={deleteAccount} disabled={busy === 'delete'} testID="backup-delete-confirm" />
        {error ? (
          <AppText variant="label" color={colors.warning}>
            {error}
          </AppText>
        ) : null}
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch.button,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontFamily: fonts.body,
    fontSize: type.body,
  },
  code: { fontFamily: fonts.bodySemi, letterSpacing: 2 },
  pair: { flexDirection: 'row', gap: space.xs },
  cell: { flex: 1 },
});
