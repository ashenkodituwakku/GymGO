/**
 * For moderators, on the Profile tab: the reviews, photos and members'
 * reports waiting for a decision. (Signing in is app/sign-in.tsx; your
 * account's settings are app/account.tsx.)
 *
 * Accounts live on the GymGO server (your own computer, or wherever it's
 * hosted). The only email an account is ever sent is a password reset link
 * it asked for.
 */

import { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, View } from 'react-native';
import { Pressable } from './motion';
import { dateLabel, serverOfflineLine } from '@/lib/copy';
import { priceLabel, type GymRecord, type Review } from '@gymgo/domain';
import { api, ApiError, OfflineError, serverHosted, type AccessOutcome, type AccountsOverview, type BugReportItem, type MemberReport } from '@/lib/api';
import { UNEXPECTED } from '@/lib/apiErrors';
import { moneyLabel } from '@/lib/places';
import { haptic } from '@/lib/haptics';
import { color, radius, shadow, space, themed } from '@/lib/theme';
import { DecideButtons, PHOTO_REASONS, REVIEW_REASONS } from './Moderation';
import { Icon } from './Icon';
import { LinesSkeleton } from './Skeleton';
import { SearchField } from './SearchField';
import { PrimaryButton, Txt } from './ui';

function messageFor(error: unknown): string {
  if (error instanceof OfflineError) {
    return serverOfflineLine(Platform.OS, serverHosted());
  }
  if (error instanceof ApiError) return error.message;
  return UNEXPECTED;
}

export function ModerationQueue({ token, records, onPublished }: { token: string; records: GymRecord[]; onPublished?: () => void }) {
  const [queue, setQueue] = useState<Review[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    api
      .moderationQueue(token)
      .then((data) => setQueue(data.reviews))
      .catch((caught: unknown) => setError(messageFor(caught)));

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const decide = async (review: Review, decision: 'publish' | 'reject', reason = 'Did not meet the review guidelines.') => {
    try {
      await api.moderate(token, review.id, decision === 'reject' ? { decision, reason } : { decision });
      haptic.success();
      setQueue((current) => (current ?? []).filter((item) => item.id !== review.id));
      // A published review changes the gym's rating in lists and cards.
      if (decision === 'publish') onPublished?.();
    } catch (caught) {
      setError(messageFor(caught));
    }
  };

  return (
    <View>
      <Txt variant="headline" style={styles.heading}>
        Reviews waiting {queue ? `(${queue.length})` : ''}
      </Txt>
      {error && <Notice icon="info" text={error} tone="danger" />}
      {/* Still on its way: rows standing in, not a heading with nothing under it. */}
      {queue === null && !error && <LinesSkeleton lines={2} label="Loading the reviews waiting" />}
      {queue?.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          Nothing to moderate.
        </Txt>
      )}
      {queue?.map((review) => {
        const gym = records.find((record) => record.location.id === review.gymId);
        return (
          <View key={review.id} style={styles.queueItem}>
            <Txt variant="footnote" color={color.labelSecondary}>
              {gym ? gym.location.name : review.gymId} · {review.overall} of 5 stars · {review.authorDisplayName}
            </Txt>
            <Txt variant="subhead">{review.body}</Txt>
            {/* The aspects it rates are published with it, so the moderator sees them too. A ternary, not &&: with none rated
                the line is '', and an empty string beside the Views crashes the phone apps ("Text strings must be rendered within a <Text>"). */}
            {aspectsLine(review) ? (
              <Txt variant="footnote" color={color.labelSecondary}>
                {aspectsLine(review)}
              </Txt>
            ) : null}
            <DecideButtons approveLabel="Publish" reasons={REVIEW_REASONS} onApprove={() => void decide(review, 'publish')} onReject={(reason) => void decide(review, 'reject', reason)} />
          </View>
        );
      })}
    </View>
  );
}

/** "Equipment 5 of 5 · Cleanliness 3 of 5", for the aspects a review rated; empty when none. */
function aspectsLine(review: Review): string {
  return (
    [
      ['Equipment', review.equipment],
      ['Cleanliness', review.cleanliness],
      ['Atmosphere', review.atmosphere],
      ['Value', review.value],
    ] as const
  )
    .filter(([, stars]) => stars !== null)
    .map(([label, stars]) => `${label} ${stars} of 5`)
    .join(' · ');
}

const OUTCOME_LABEL: Record<AccessOutcome | 'closed' | 'open', string> = {
  walked_in: 'walked in',
  booked_first: 'had to book first',
  turned_away: 'turned away',
  closed: 'says it has closed',
  open: 'says it’s still open',
};

/**
 * Members' price, visit and open-or-closed reports show straight away, so moderators look
 * over the latest and remove any that are wrong or abusive.
 */
export function MemberReportQueue({ token, records }: { token: string; records: GymRecord[] }) {
  const [reports, setReports] = useState<MemberReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .memberReports(token)
      .then((data) => setReports(data.reports))
      .catch((caught: unknown) => setError(messageFor(caught)));
  }, [token]);

  const remove = async (report: MemberReport) => {
    try {
      await api.removeMemberReport(token, report);
      haptic.success();
      setReports((current) => (current ?? []).filter((item) => !(item.kind === report.kind && item.gymId === report.gymId && item.userId === report.userId)));
    } catch (caught) {
      setError(messageFor(caught));
    }
  };

  return (
    <View>
      <Txt variant="headline" style={styles.heading}>
        Latest member reports {reports ? `(${reports.length})` : ''}
      </Txt>
      {error && <Notice icon="info" text={error} tone="danger" />}
      {reports === null && !error && <LinesSkeleton lines={2} label="Loading the latest member reports" />}
      {reports?.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          No reports yet.
        </Txt>
      )}
      {reports?.map((report) => {
        const gym = records.find((record) => record.location.id === report.gymId);
        const what =
          report.kind === 'price' && report.amountMinor !== null
            ? `paid ${report.currency ? priceLabel(report.amountMinor, report.currency) : moneyLabel(report.amountMinor, '')} for a visit`
            : `${report.outcome ? OUTCOME_LABEL[report.outcome] : 'visited'}`;
        return (
          <View key={`${report.kind}-${report.gymId}-${report.userId}`} style={styles.queueItem}>
            <Txt variant="footnote" color={color.labelSecondary}>
              {gym ? gym.location.name : report.gymId} · {report.author} · {dateLabel(report.on)}
            </Txt>
            <Txt variant="subhead">{what}</Txt>
            <PrimaryButton label="Remove" tone="danger" onPress={() => void remove(report)} />
          </View>
        );
      })}
    </View>
  );
}

const BUG_STATUS: Record<BugReportItem['status'], string> = { sent: 'Emailed', pending: 'Not emailed yet', failed: 'Couldn’t be emailed' };

/**
 * Bug reports from the app, newest first. They're emailed to the team when
 * the server has email set up; this is where they can always be read.
 */
export function BugReportQueue({ token }: { token: string }) {
  const [data, setData] = useState<{ emailing: boolean; reports: BugReportItem[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    api
      .bugReports(token)
      .then(setData)
      .catch((caught: unknown) => setError(messageFor(caught)));
  }, [token]);

  return (
    <View>
      <Txt variant="headline" style={styles.heading}>
        Bug reports {data ? `(${data.reports.length})` : ''}
      </Txt>
      {error && <Notice icon="info" text={error} tone="danger" />}
      {data && !data.emailing && <Notice icon="info" text="This server doesn’t email reports yet (no GYMGO_SMTP_URL set), so they’re only here." />}
      {data?.reports.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          No reports yet.
        </Txt>
      )}
      {data?.reports.map((report) => {
        const expanded = open === report.id;
        return (
          <Pressable
            key={report.id}
            onPress={() => setOpen(expanded ? null : report.id)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            aria-expanded={expanded}
            style={styles.queueItem}
          >
            <Txt variant="footnote" color={color.labelSecondary}>
              {new Date(report.createdAt).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} ·{' '}
              {report.topic === 'copyright' ? 'Copyright notice · ' : ''}
              {report.reporter?.displayName ?? 'Not signed in'} · {BUG_STATUS[report.status]}
            </Txt>
            <Txt variant="subhead" numberOfLines={expanded ? undefined : 3}>
              {report.description}
            </Txt>
            {expanded && (
              <View style={styles.bugDetails}>
                {!!report.replyTo && (
                  <Txt variant="footnote" color={color.labelSecondary}>
                    Reply to {report.replyTo}
                  </Txt>
                )}
                {report.context.map((line) => (
                  <Txt key={line.label} variant="footnote" color={color.labelSecondary}>
                    {line.label}: {line.value}
                  </Txt>
                ))}
                {report.lastError && report.status !== 'sent' && (
                  <Txt variant="footnote" color={color.dangerInk}>
                    Email problem: {report.lastError}
                  </Txt>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Members' photos waiting for a moderator. Publish only a photo that shows
 * this gym and no one's face without their say-so; it will carry the
 * uploader's name.
 */
export function PhotoQueue({ token, records, onPublished }: { token: string; records: GymRecord[]; onPublished: () => void }) {
  const [queue, setQueue] = useState<Awaited<ReturnType<typeof api.photoQueue>>['photos'] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .photoQueue(token)
      .then((data) => setQueue(data.photos))
      .catch((caught: unknown) => setError(messageFor(caught)));
  }, [token]);

  const decide = async (photoId: string, decision: 'publish' | 'reject', reason = 'Did not meet the photo guidelines.') => {
    try {
      await api.moderatePhoto(token, photoId, decision === 'reject' ? { decision, reason } : { decision });
      haptic.success();
      setQueue((current) => (current ?? []).filter((item) => item.id !== photoId));
      if (decision === 'publish') onPublished();
    } catch (caught) {
      setError(messageFor(caught));
    }
  };

  return (
    <View>
      <Txt variant="headline" style={styles.heading}>
        Photos waiting {queue ? `(${queue.length})` : ''}
      </Txt>
      {error && <Notice icon="info" text={error} tone="danger" />}
      {queue === null && !error && <LinesSkeleton lines={2} label="Loading the photos waiting" />}
      {queue?.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          Nothing to check.
        </Txt>
      )}
      {queue && queue.length > 0 && (
        <Txt variant="footnote" color={color.labelSecondary} style={styles.guide}>
          Publish it only if it shows that gym and no one who looks like they didn’t agree to be in it.
        </Txt>
      )}
      {queue?.map((photo) => {
        const gym = records.find((record) => record.location.id === photo.gymId);
        return (
          <View key={photo.id} style={styles.queueItem}>
            {photo.dataUrl ? (
              <Image source={{ uri: photo.dataUrl }} style={styles.queuePhoto} resizeMode="cover" />
            ) : (
              <Txt variant="footnote" color={color.labelSecondary}>
                The file is missing.
              </Txt>
            )}
            <Txt variant="footnote" color={color.labelSecondary}>
              {gym ? gym.location.name : photo.gymId} · by {photo.credit}
            </Txt>
            <DecideButtons approveLabel="Publish" reasons={PHOTO_REASONS} onApprove={() => void decide(photo.id, 'publish')} onReject={(reason) => void decide(photo.id, 'reject', reason)} />
          </View>
        );
      })}
    </View>
  );
}

const ROLE_LABEL: Record<string, string> = { member: 'Member', owner: 'Gym owner', moderator: 'Moderator', admin: 'Admin' };
/** Drawn at once; more than this, and finding one is quicker than scrolling. */
const ACCOUNTS_SHOWN = 100;

/**
 * Every account on this server, for an admin (Moderation › Accounts): how
 * many, how many pay and how many are new and signed in this week, then
 * each one, newest first, with its name, email, role, plan, whether it's
 * blocked, and when it was made and last signed in. Never a password. Type
 * to find one.
 */
export function AccountList({ token }: { token: string }) {
  const [data, setData] = useState<AccountsOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [find, setFind] = useState('');

  useEffect(() => {
    api
      .adminAccounts(token)
      .then(setData)
      .catch((caught: unknown) => setError(messageFor(caught)));
  }, [token]);

  const text = find.trim().toLowerCase();
  const matching = data ? data.accounts.filter((account) => !text || account.email.toLowerCase().includes(text) || account.name.toLowerCase().includes(text)) : [];
  const day = (iso: string) => dateLabel(iso, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <View style={styles.accounts}>
      <Txt variant="headline" style={styles.heading}>
        Accounts {data ? `(${data.total})` : ''}
      </Txt>
      {error && <Notice icon="info" text={error} tone="danger" />}
      {!data && !error && <LinesSkeleton lines={3} label="Loading the accounts" />}
      {data && (
        <>
          <Txt variant="subhead" color={color.labelSecondary}>
            {`${data.paying} on Pro or Max · last 7 days: ${data.newThisWeek} new, ${data.signedInThisWeek} signed in · ${data.staff} staff · ${data.blocked} blocked`}
          </Txt>
          {data.total > 5 && <SearchField value={find} onChange={setFind} placeholder="Find a name or email" accessibilityLabel="Find an account by name or email" />}
          {matching.slice(0, ACCOUNTS_SHOWN).map((account) => (
            <View key={account.id} style={styles.queueItem}>
              <Txt variant="headline" numberOfLines={1}>
                {account.name}
              </Txt>
              <Txt variant="subhead" numberOfLines={1}>
                {account.email}
              </Txt>
              <Txt variant="footnote" color={account.blocked ? color.dangerInk : color.labelSecondary}>
                {[
                  ROLE_LABEL[account.role] ?? account.role,
                  account.plan === 'max' ? 'Max' : account.plan === 'pro' ? 'Pro' : null,
                  account.blocked ? 'Blocked' : null,
                  `Joined ${day(account.createdAt)}`,
                  account.lastSignInAt ? `last signed in ${day(account.lastSignInAt)}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Txt>
            </View>
          ))}
          {matching.length > ACCOUNTS_SHOWN && (
            <Txt variant="footnote" color={color.labelSecondary}>
              {`Showing the newest ${ACCOUNTS_SHOWN} of ${matching.length}. Find one by name or email to see it.`}
            </Txt>
          )}
          {text !== '' && matching.length === 0 && (
            <Txt variant="subhead" color={color.labelSecondary}>
              No account’s name or email has “{find.trim()}” in it.
            </Txt>
          )}
        </>
      )}
    </View>
  );
}

export function Notice({ icon, text, tone = 'brand' }: { icon: 'info' | 'offline'; text: string; tone?: 'brand' | 'danger' }) {
  return (
    <View style={[styles.notice, { backgroundColor: tone === 'danger' ? color.dangerTint : color.brandTint }]}>
      <Icon name={icon} size={15} color={tone === 'danger' ? color.dangerInk : color.brand} />
      <Txt variant="footnote" style={styles.flex}>
        {text}
      </Txt>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { paddingHorizontal: space[4], paddingBottom: space[8], gap: space[4] },
  lede: { marginTop: -space[2] },
  form: { gap: space[3] },
  switch: { alignSelf: 'center', paddingVertical: space[2] },
  small: { textAlign: 'center' },
  flex: { flex: 1 },
  guide: { marginBottom: space[2] },
  queuePhoto: { width: '100%', height: 180, borderRadius: radius.md },

  profile: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: color.brandFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: { marginTop: space[2], marginBottom: space[2] },
  list: {
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: color.cardGlass,
    overflow: 'hidden',
    ...shadow.plate,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  actions: { gap: space[2], marginTop: space[2] },

  bugDetails: { gap: 2, marginTop: space[1] },
  accounts: { gap: space[2] },
  queueItem: {
    gap: space[2],
    padding: space[3],
    marginBottom: space[2],
    borderRadius: radius.md,
    backgroundColor: color.cardGlass,
  },
  queueButtons: { flexDirection: 'row', gap: space[2] },
  settings: { gap: space[2] },

  notice: {
    flexDirection: 'row',
    gap: space[2],
    alignItems: 'flex-start',
    padding: space[3],
    borderRadius: radius.md,
  },
}));
