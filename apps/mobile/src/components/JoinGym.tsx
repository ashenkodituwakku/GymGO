/**
 * "Join this gym" on a gym's card: what signing up costs, where the gym
 * publishes it, and a way to its own sign-up page.
 *
 * GymGO doesn't sell memberships: joining happens with the gym itself, on
 * its site or at its desk. Every price shown carries its source and when it
 * was read; a fee the gym doesn't publish says "not published", never $0.
 */

import { Linking, StyleSheet, View } from 'react-native';
import { describeMembership, formatMoney, type GymRecord, type VisitOffer } from '@gymgo/domain';
import { isChainEvidence } from '@gymgo/osm';
import { color, currentLook, face, radius, shadow, space, themed } from '@/lib/theme';
import { Icon } from './Icon';
import { Fold, PrimaryButton, Txt } from './ui';
import { Pressy } from './motion';
import { openPage } from '@/lib/actions';

/** The membership offers a gym publishes, cheapest per week first. */
export function membershipsOf(record: GymRecord): VisitOffer[] {
  const weekly = (offer: VisitOffer) => describeMembership(offer)?.effectiveWeeklyMinor ?? Number.POSITIVE_INFINITY;
  // Open to everyone first, cheapest first; plans only some can buy (students, FIFO workers) after.
  return record.offers
    .filter((offer) => offer.productType === 'membership')
    .sort((a, b) => Number(Boolean(a.eligibility.onlyFor)) - Number(Boolean(b.eligibility.onlyFor)) || weekly(a) - weekly(b));
}

/**
 * Where to sign up: the page the membership price was read from, else the
 * gym's own site. A franchise's price for every club was read from a page
 * like its terms, not this club's sign-up, so that goes to the gym's site.
 */
export function joinUrl(record: GymRecord): string | null {
  for (const offer of membershipsOf(record)) {
    if (offer.priceBasis || offer.provenance.sources.every(isChainEvidence)) continue;
    const page = offer.provenance.sources.find((source) => source.sourceType === 'operator_website' && source.evidenceRef?.startsWith('http'));
    if (page?.evidenceRef) return page.evidenceRef;
  }
  return record.location.website ?? null;
}

/** "$11.95 per week", or what's known about a fee. */
function feeLine(label: string, minor: number | null, currency: VisitOffer['currency']): string {
  if (minor === null) return `${label}: not published`;
  if (minor === 0) return `No ${label.toLowerCase()}`;
  return `${label}: ${formatMoney(minor, currency)}`;
}

/** "From " or "About " before a franchise's price that this club may not charge exactly. */
function basisWord(offer: VisitOffer): string {
  return offer.priceBasis === 'from' ? 'From ' : offer.priceBasis === 'recommended' ? 'About ' : '';
}

const CHAIN_NOTE = 'Prices published by the chain for all its clubs. Each club sets its own prices, so check with this one before you join.';

/**
 * What to say when the gym's own sources disagree on a price: what the
 * evidence found, where it says ("$18.95 on the home page, $16.95 on the
 * contact page…"), or else that they disagree. Null when none do. (A
 * disagreement with no note of its own used to show no warning at all.)
 */
function conflictOf(offers: VisitOffer[]): { text: string; found: boolean } | null {
  const disputed = offers.find((offer) => offer.provenance.status === 'conflicting');
  if (!disputed) return null;
  const note = disputed.provenance.conflictNote?.trim();
  if (note) return { text: note, found: true };
  const text = offers.length > 1
    ? 'The gym’s pages disagree on these prices. Check with the gym before you join.'
    : 'The gym’s pages disagree on this price. Check with the gym before you join.';
  return { text, found: false };
}

/** A caution about the prices above (where they came from, or that sources disagree): set apart, and read left to right. */
function PriceNote({ text }: { text: string }) {
  return (
    <View style={styles.note}>
      <Icon name="info" size={14} color={color.maybeInk} />
      <Txt variant="footnote" color={color.maybeInk} style={styles.flex}>
        {text}
      </Txt>
    </View>
  );
}

/**
 * Membership prices, centred near the top of a gym's card: every tier the
 * gym publishes, side by side, and the way to sign up. Nothing when the gym
 * publishes none (Join this gym, further down, says so).
 */
export function MembershipBanner({ record }: { record: GymRecord }) {
  const tiers = membershipsOf(record).filter((offer) => offer.baseAmountMinor !== null);
  if (tiers.length === 0) return null;
  const url = record.location.isDemoData ? null : joinUrl(record);
  const disagree = conflictOf(tiers);
  return (
    // A named group in a browser: "summary" came out there as a region with no name, which says nothing.
    <View style={styles.banner} role="group" aria-label="Membership prices">
      <Txt variant="label" color={color.brand} style={styles.center}>
        {tiers.length > 1 ? `Membership · ${tiers.length} options` : 'Membership'}
      </Txt>
      <View style={styles.pills}>
        {tiers.map((offer) => {
          const view = describeMembership(offer);
          return (
            <View
              key={offer.id}
              style={[styles.pill, tiers.length === 4 && styles.pillHalf]}
              accessible
              accessibilityLabel={`${offer.label}: ${basisWord(offer)}${formatMoney(offer.baseAmountMinor!, offer.currency)} ${view?.billingLabel ?? ''}${offer.eligibility.onlyFor ? `, ${offer.eligibility.onlyFor} only` : ''}`}
            >
              {/* The name (and who it's for) at the top, the price at the foot: both line up along a row. */}
              <View style={styles.pillTop}>
                {/* A tier called just "Membership" would only repeat the heading above it. */}
                {/* In full, however many lines it takes: a plan's name is part of what it costs ("Unlimited classes and gym"). */}
                {!/^\s*membership\s*$/i.test(offer.label) && (
                  <Txt variant="caption" color={color.labelSecondaryOnTint} style={styles.center} hyphens>
                    {offer.label}
                  </Txt>
                )}
                {/* Full ink and semibold: the orange read 4.0 to 1 on the accent's tint in light, and the words say it anyway. */}
                {!!offer.eligibility.onlyFor && (
                  <Txt variant="caption" color={color.label} style={[styles.center, face('semibold')]}>
                    {`${offer.eligibility.onlyFor} only`}
                  </Txt>
                )}
              </View>
              <View style={styles.pillFoot}>
                <Txt variant="headline" style={styles.center}>
                  {basisWord(offer)}
                  {formatMoney(offer.baseAmountMinor!, offer.currency)}
                </Txt>
                {view && (
                  <Txt variant="caption" color={color.labelSecondaryOnTint} style={styles.center}>
                    {view.billingLabel}
                  </Txt>
                )}
              </View>
            </View>
          );
        })}
      </View>
      {!!disagree && <PriceNote text={disagree.text} />}
      {tiers.some((offer) => offer.priceBasis) && <PriceNote text={CHAIN_NOTE} />}
      {url && (
        <Pressy onPress={() => openPage(url)} accessibilityRole="link" style={styles.signUp}>
          <Txt variant="subhead" color={color.brand} style={styles.bold}>
            Sign up on their website ↗
          </Txt>
        </Pressy>
      )}
    </View>
  );
}

/**
 * What joining costs, in a line ("From A$19.99 per week", "About A$24.95 per
 * week"), or null when the gym publishes no price. The "from" price is one
 * anyone can buy: a plan only for students or FIFO workers isn't it. Used
 * by Join this gym and by Compare, so the two always agree.
 */
export function membershipLine(record: GymRecord): string | null {
  const memberships = membershipsOf(record).filter((offer) => offer.baseAmountMinor !== null);
  const open = memberships.filter((offer) => !offer.eligibility.onlyFor);
  const cheapest = open[0] ?? memberships[0];
  const view = cheapest ? describeMembership(cheapest) : null;
  if (!cheapest || !view) return null;
  const word = open.length > 1 || cheapest.priceBasis === 'from' ? 'From ' : basisWord(cheapest);
  const only = cheapest.eligibility.onlyFor ? ` (${cheapest.eligibility.onlyFor.toLowerCase()} only)` : '';
  return `${word}${formatMoney(cheapest.baseAmountMinor!, cheapest.currency)} ${view.billingLabel}${only}`;
}

export function JoinGym({ record }: { record: GymRecord }) {
  const memberships = membershipsOf(record);
  const url = record.location.isDemoData ? null : joinUrl(record);
  const phone = record.location.isDemoData ? null : record.location.phone;
  const summary = membershipLine(record) ?? 'Membership prices not published';

  const conflict = conflictOf(memberships);
  return (
    <Fold icon="cards" title="Join this gym" summary={summary}>
      {conflict && (
        <Txt variant="footnote" color={color.maybeInk}>
          {conflict.found ? `Sources disagree: ${conflict.text}` : conflict.text}
        </Txt>
      )}
      {memberships.some((offer) => offer.priceBasis) && (
        <Txt variant="footnote" color={color.maybeInk}>
          {CHAIN_NOTE}
        </Txt>
      )}
      {memberships.map((offer) => {
        const view = describeMembership(offer);
        const terms = offer.membershipTerms;
        const source = offer.provenance.sources[0];
        return (
          <View key={offer.id} style={styles.plan}>
            <View style={styles.planHead}>
              <View style={styles.flex}>
                <Txt variant="headline">{offer.label}</Txt>
                {!!offer.eligibility.onlyFor && (
                  <Txt variant="footnote" color={color.maybeInk} style={face('semibold')}>
                    {`${offer.eligibility.onlyFor} only`}
                  </Txt>
                )}
                {offer.inclusions.some((item) => item !== offer.label) && (
                  <Txt variant="footnote" color={color.labelSecondary}>
                    {offer.inclusions.filter((item) => item !== offer.label).join(' · ')}
                  </Txt>
                )}
              </View>
              <View style={styles.price}>
                <Txt variant="figure">{offer.baseAmountMinor === null ? 'Ask' : `${basisWord(offer)}${formatMoney(offer.baseAmountMinor, offer.currency)}`}</Txt>
                {view && (
                  <Txt variant="caption" color={color.labelSecondary}>
                    {view.billingLabel}
                  </Txt>
                )}
              </View>
            </View>
            {terms && view && (
              <View style={styles.terms}>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {feeLine('Joining fee', terms.joiningFeeMinor, offer.currency)} · {feeLine('Card fee', terms.accessCardFeeMinor, offer.currency)}
                </Txt>
                <Txt variant="footnote" color={color.labelSecondary}>
                  {view.minimumTermLabel} · {view.cancellationLabel}
                </Txt>
                {terms.notes.map((note) => (
                  <Txt key={note} variant="footnote" color={color.labelSecondary}>
                    {note}
                  </Txt>
                ))}
              </View>
            )}
            {source && (
              <Txt variant="caption" color={color.labelSecondary}>
                {source.label} · read {new Date(source.checkedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
              </Txt>
            )}
          </View>
        );
      })}
      {memberships.length === 0 && (
        <Txt variant="subhead" color={color.labelSecondary}>
          This gym doesn’t publish its membership prices. {url ? 'Its website may say more.' : phone ? 'Ask when you call.' : ''}
        </Txt>
      )}
      {url ? (
        <PrimaryButton
          label={memberships.length ? 'Sign up on their website' : 'Ask about joining on their website'}
          icon="website"
          tone={memberships.length ? 'brand' : 'quiet'}
          onPress={() => openPage(url)}
        />
      ) : phone ? (
        <PrimaryButton label="Call to ask about joining" icon="call" tone="quiet" onPress={() => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`).catch(() => undefined)} />
      ) : null}
      {(url || phone) && (
        <Txt variant="caption" color={color.labelSecondary}>
          You sign up directly with the gym. GymGO doesn’t take payment or share your details. Prices can change, so check before you sign.
        </Txt>
      )}
    </Fold>
  );
}

const styles = themed(() =>
  StyleSheet.create({
    flex: { flex: 1 },
    center: { textAlign: 'center' },
    bold: face('semibold'),
    // On the sheet's glass, as the place card's other cards are.
    banner: { gap: space[2], padding: space[4], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.cardGlass, alignItems: 'center', ...(currentLook().solid ? shadow.card : null) },
    pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[2], alignSelf: 'stretch' },
    // The name at the top of each tile and the price at its foot, so both line up along a row when one plan's name takes more lines.
    pill: { minWidth: 92, flexGrow: 1, flexBasis: 92, maxWidth: 160, alignItems: 'center', justifyContent: 'space-between', gap: space[1], paddingVertical: space[2], paddingHorizontal: space[2], borderRadius: radius.md, backgroundColor: color.brandWash, boxShadow: `inset 0px 0px 0px 1px ${color.brandTint}` },
    pillTop: { alignItems: 'center', gap: 1 },
    pillFoot: { alignItems: 'center', gap: 1 },
    note: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], alignSelf: 'stretch', padding: space[3], borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: color.maybeTint },
    // Four as two rows of two, rather than three and one left over.
    pillHalf: { flexBasis: '40%', maxWidth: '100%' },
    signUp: { paddingVertical: space[1], paddingHorizontal: space[3] },
    plan: { gap: space[1], paddingBottom: space[3], marginBottom: space[1], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.separator },
    planHead: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
    price: { alignItems: 'flex-end' },
    terms: { gap: 2 },
  }),
);
