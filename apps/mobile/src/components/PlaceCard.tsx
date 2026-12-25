/**
 * A gym's place card, in the order you'd ask: photos if there are any, a
 * row of actions, can I get in and when, what it costs and what it's like in
 * three facts, joining, and then the detail under a few plain headings,
 * folded away until you want it.
 *
 * Everything the card says comes from the same evaluation that coloured the
 * pin and placed the row, so the three can never disagree.
 */

import { startTransition, useEffect, useOptimistic, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import {
  EQUIPMENT_TYPES,
  amenityLabel,
  assessAllOffers,
  describeMembership,
  equipmentLabel,
  formatMoney,
  isMultiVisitProduct,
  productTypeLabel,
  summariseWeek,
  type AccessSchedule,
  type GymSearchResult,
  type Provenance,
  type Tri,
} from '@gymgo/domain';
import { TIER, accessLine, checkedAgo, gymDistanceLine, ratingShort, sourceLabel, timeLabel } from '@/lib/copy';
import { directionsUrl, openDirectionsUrl, openPage, shareGym, shareLine } from '@/lib/actions';
import { addressLines, callQuestions, depositLine, priceLine } from '@/lib/present';
import { color, currentLook, face, NO_TOUCH, radius, shadow, space, themed, type } from '@/lib/theme';
import { NEW_ON_MAP, isNewOnMap } from '@/lib/newOnMap';
import { haptic } from '@/lib/haptics';
import { Icon, type IconName } from './Icon';
import { StateGlyphRow } from './StateGlyphRow';
import { useApp } from '@/lib/app-state';
import { LogoBadge, LogoCredit, useGymMark } from './BrandLogo';
import { GLASS_FADE, Glass } from './Glass';
import { FADE_IN, FADE_OUT, Pressable, SETTLE } from './motion';
import { HoursToday } from './HoursToday';
import { ActionButton, CloseButton, Fold, FoldGroup, InfoRow, LinkRow, RoundToggle, TIER_COLOUR, Txt, LiveLine } from './ui';
import { AskGymPal } from './AskGymPal';
import { JoinGym, Membership } from './JoinGym';
import { LIMITED } from '@/lib/limited';

/** What kind of gym it is, before its suburb. */
export const TRAINING: Record<string, string> = {
  full_gym: 'Gym',
  strength_focused: 'Strength gym',
  functional: 'Functional',
  aquatic_centre: 'Aquatic centre',
  studio: 'Studio',
  crossfit_box: 'CrossFit box',
};

/**
 * The name and close button. Separate from the card so the sheet can pin it
 * while the detail scrolls under it, as Maps does.
 *
 * It is clear while the card is at rest, so the glass sheet shows through
 * unbroken. A frosted strip fades in only once content scrolls beneath it:
 * iOS 26's scroll-edge effect.
 */
export function PlaceHeader({
  result,
  onClose,
  onExpand,
  scrolled,
  topPadding = 0,
}: {
  result: GymSearchResult;
  onClose: () => void;
  /** Opens the gym's full page, as Google Maps expands a place's pop-up. */
  onExpand?: () => void;
  scrolled: boolean;
  /** Extra space above the name, inside the frosted strip. */
  topPadding?: number;
}) {
  const location = result.record.location;
  const { compare, toggleCompare, filters } = useApp();
  const comparing = compare.includes(location.id);
  const subtitle = [
    TRAINING[location.trainingTypes[0] ?? 'full_gym'] ?? 'Gym',
    location.address.suburb,
    result.distanceKm !== null ? gymDistanceLine(result.distanceKm, location.address.countryCode, filters.placeName) : null,
    isNewOnMap(location) ? NEW_ON_MAP : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const hasLogo = useGymMark(location) !== null;
  const title = (
    <View style={styles.headerText}>
      {/* A section of the map's page (the gym's own page has its own title). */}
      <Txt variant="title" numberOfLines={2} accessibilityRole="header" level={2}>
        {location.name}
      </Txt>
      <Txt variant="subhead" color={color.labelSecondary}>
        {subtitle}
      </Txt>
    </View>
  );
  const buttons = (
    <>
      {onExpand && <RoundToggle icon="expand" label="Open full screen" onPress={onExpand} />}
      <CompareToggle on={comparing} onToggle={() => toggleCompare(location.id)} />
      <CloseButton onPress={onClose} />
    </>
  );

  return (
    <View style={[styles.headerBar, { paddingTop: topPadding }]}>
      {scrolled && <Glass kind="bar" fade style={[NO_TOUCH, StyleSheet.absoluteFill, Platform.OS === 'web' && styles.stripReach]} />}
      {hasLogo ? (
        // The logo and the buttons share the top row, so the name has the full width under them.
        <>
          <View style={[styles.header, styles.headerTop]}>
            <LogoBadge location={location} />
            <View style={styles.flex} />
            {buttons}
          </View>
          {title}
        </>
      ) : (
        <View style={styles.header}>
          {title}
          {buttons}
        </View>
      )}
    </View>
  );
}

export function PlaceCard({
  result,
  visitMinute,
  visitDate,
  saved = false,
  onToggleSave,
  onOpenGoogle,
  onOpenWorkout,
  asOf,
  reviewsKnown,
  photos,
  place,
  memberKit,
  workoutFit,
  classes,
  memberPrices,
  memberAccess,
  statusWarning,
  memberStatus,
  reviews,
  notes,
  collect,
  busy,
  owner,
  dayPass,
  saveAndShareElsewhere = false,
  staged = false,
  actionsFirst = false,
}: {
  /**
   * The row of actions (Go, Call, Website, Save, Share) above the photos, as
   * Apple Maps orders a place: Explore's card on a phone opens at a little
   * over half the screen, and under a 180-point photo the row was cut off at
   * its foot (on a small iPhone, behind the tab bar altogether).
   */
  actionsFirst?: boolean;
  /**
   * The folded detail a frame after the rest (Explore's card, opened as the
   * map flies to the gym). Not on the gym's own page, which puts its scroll
   * back after a redraw and needs the whole page there to do it.
   */
  staged?: boolean;
  result: GymSearchResult;
  visitMinute: number;
  visitDate: string;
  /** Whether it's saved, and saving it, for the action row's Save: not needed where that's elsewhere (saveAndShareElsewhere). */
  saved?: boolean;
  onToggleSave?: () => void;
  /** The live Google Maps page for this gym (its own screen, away from our map). */
  onOpenGoogle: () => void;
  /** Save and Share are in the screen's own top bar (the gym page), so the action row leaves them out. */
  saveAndShareElsewhere?: boolean;
  /** The workout generator, for this gym's machines. */
  onOpenWorkout: () => void;
  asOf: Date;
  /** Whether GymGO's reviews have been read from the server: until then (offline, or the limited version, which has
   *  none) a gym with no rating says its reviews are unknown, not "None yet". */
  reviewsKnown: boolean;
  /** Members' photos across the top, which need the account and the server. */
  photos: React.ReactNode;
  /** More rows on the place itself, under its address: Street View, the way to add a first photo. */
  place?: React.ReactNode;
  /** What members say the gym has, likewise. */
  memberKit: React.ReactNode;
  /** "Can I do this workout here?": a saved workout checked against what's known to be here (components/WorkoutFit.tsx). */
  workoutFit?: React.ReactNode;
  /** The gym's weekly classes, from its verified owner (components/ClassTimetable.tsx). */
  classes?: { node: React.ReactNode; summary: string } | null;
  /** What members paid for a visit, under the gym's own prices. */
  memberPrices?: React.ReactNode;
  /** How getting in went for visiting members, under the gym's own rules. */
  memberAccess?: React.ReactNode;
  /** A warning, at the top, when members say the gym has closed. */
  statusWarning?: React.ReactNode;
  /** Saying whether it has closed, under "Where this comes from". */
  memberStatus?: React.ReactNode;
  /** The live reviews section, likewise. */
  reviews: React.ReactNode;
  /** Your own notes on the gym, a fold of its own. */
  notes?: React.ReactNode;
  /** Checking in to collect the gym. */
  collect?: React.ReactNode;
  /** How busy members there now say it is. */
  busy?: React.ReactNode;
  /** The gym's verified owner, or claiming it. */
  owner?: React.ReactNode;
  /** A partner day pass, when GymGO has one agreed with the gym. */
  dayPass?: React.ReactNode;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const askTurn = useSharedValue(0);
  useEffect(() => {
    askTurn.value = withSpring(asking ? 90 : 0, SETTLE);
  }, [asking, askTurn]);
  const askChevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${askTurn.value}deg` }] }));
  // Staged (Explore), the folded detail (some 400 of the card's 900 parts)
  // comes a frame after the rest, as a transition: drawn all at once, the
  // whole card landed on the frame a gym was picked in, as the map set off
  // towards it, which stuttered. The top of the card (photos, actions, the
  // facts) is what's seen first.
  const [detail, setDetail] = useState(!staged);
  useEffect(() => {
    if (detail) return;
    const frame = requestAnimationFrame(() => startTransition(() => setDetail(true)));
    return () => cancelAnimationFrame(frame);
  }, [detail]);
  const record = result.record;
  const location = record.location;
  const tone = TIER_COLOUR[result.tier];
  const tier = TIER[result.tier];
  const price = priceLine(result.offers);
  const deposit = depositLine(result.offers);

  const offers = assessAllOffers(record.offers, { visitLocalDate: visitDate, asOf });
  // Memberships have their own section below (Join this gym).
  const longer = record.offers.filter((offer) => isMultiVisitProduct(offer) && offer.productType !== 'membership');
  const visitOffers = record.offers.filter((offer) => !isMultiVisitProduct(offer) && offer.productType !== 'membership');
  const reasons = result.limitations.slice(0, 3);
  // Not for an invented demo gym: there's nobody to call. The four that matter most on the day.
  const questions = location.isDemoData || result.tier === 'confirmed' ? [] : callQuestions(result, `at ${timeLabel(visitMinute)}`).slice(0, 4);
  const kit = record.equipment.filter((item) => item.presence === 'yes');
  const guestHours = result.access.visitorSchedule ? summariseWeek(result.access.visitorSchedule)[0] : null;
  const sources = sourcesOf(record);
  const address = addressLines(location.address);

  // Demo listings have invented addresses and numbers. Say so, rather than
  // opening a map to nowhere or dialling a stranger.
  const demo = (what: string) => () => setNotice(`This is a demo listing. ${what}`);

  // Real listings hand off to the platform: the device's own maps (directionsUrl), the dialler, and an in-app browser.
  const directions = () => {
    void openDirectionsUrl(directionsUrl(location.name, location.position)).catch(() => setNotice("Couldn’t open a maps app on this device."));
  };
  const call = () => {
    if (!location.phone) return setNotice('No phone number on record for this gym.');
    void Linking.openURL(`tel:${location.phone.replace(/\s+/g, '')}`).catch(() =>
      setNotice("This device can’t make calls."),
    );
  };
  const website = () => {
    if (!location.website) return setNotice('No website on record for this gym.');
    openPage(location.website);
  };

  return (
    <View style={styles.wrap}>
      {!actionsFirst && photos}

      {/* Actions -------------------------------------------------------- */}
      <Animated.View style={styles.actions}>
        <ActionButton
          icon="directions"
          wide={saveAndShareElsewhere}
          label="Go"
          // "Go" fits the button at any text size, as in Maps; said in full to a screen reader.
          accessibilityLabel={`Go: directions to ${location.name}`}
          primary
          onPress={location.isDemoData ? demo('There are no directions to a demo gym.') : directions}
        />
        <ActionButton
          icon="call"
          wide={saveAndShareElsewhere}
          label="Call"
          unavailable={!location.isDemoData && !location.phone}
          accessibilityLabel={!location.isDemoData && !location.phone ? 'Call: no phone number on record' : undefined}
          onPress={location.isDemoData ? demo('Its phone number isn’t real.') : call}
        />
        <ActionButton
          icon="website"
          wide={saveAndShareElsewhere}
          label="Website"
          unavailable={!location.isDemoData && !location.website}
          accessibilityLabel={!location.isDemoData && !location.website ? 'Website: none on record' : undefined}
          onPress={location.isDemoData ? demo('It doesn’t have a website.') : website}
        />
        {!saveAndShareElsewhere && (
          <>
            <SaveAction saved={saved} onToggle={onToggleSave} />
            <ActionButton
              icon="share"
              label="Share"
              onPress={
                location.isDemoData
                  ? demo('There’s nothing to share.')
                  : () => void shareGym(record).then((outcome) => setNotice(shareLine(outcome)))
              }
            />
          </>
        )}
      </Animated.View>

      {actionsFirst && photos}

      <LiveLine fadesOut>
        {notice && (
          <Animated.View style={styles.notice} entering={FADE_IN} exiting={FADE_OUT}>
            <Icon name="info" size={15} color={color.brandOnTint} />
            <Txt variant="footnote" style={styles.flex}>
              {notice}
            </Txt>
          </Animated.View>
        )}
      </LiveLine>

      {statusWarning}

      {/* The one answer ------------------------------------------------- */}
      <View style={[styles.verdict, { backgroundColor: tone.tint }]}>
        <View style={styles.verdictHead}>
          <View style={[styles.verdictIcon, { backgroundColor: tone.fill }]}>
            <Icon name={tone.icon} size={22} color={color.onBrand} />
          </View>
          <View style={styles.flex}>
            <Txt variant="title2" color={tone.ink}>
              {tier.label}
            </Txt>
            <Txt variant="subhead" color={color.label}>
              {accessLine(result.access.verdict, visitMinute)}
            </Txt>
          </View>
        </View>
        {reasons.length > 0 && (
          <View style={styles.reasons}>
            {reasons.map((reason, index) => (
              <View key={`${reason.code}-${index}`} style={styles.reason}>
                <View style={[styles.bullet, { backgroundColor: tone.fill }]} />
                <Txt variant="footnote" color={color.label} style={styles.flex}>
                  {reason.message}
                </Txt>
              </View>
            ))}
          </View>
        )}
        {questions.length > 0 && (
          <>
            <Pressable
              onPress={() => {
                haptic.select();
                setAsking(!asking);
              }}
              accessibilityRole="button"
              aria-expanded={asking}
              style={({ pressed }) => [styles.askButton, pressed && { opacity: 0.7 }]}
            >
              <Txt variant="subhead" style={[styles.flex, face('semibold')]}>
                What to ask when you call
              </Txt>
              <Animated.View style={askChevron}>
                <Icon name="chevron" size={14} color={color.label} />
              </Animated.View>
            </Pressable>
            {asking && (
              <Animated.View style={styles.ask} entering={FADE_IN}>
                {questions.map((question, index) => (
                  <View key={question} style={styles.askRow}>
                    <Txt variant="subhead" style={[styles.askNumber, face('semibold')]}>{`${index + 1}.`}</Txt>
                    <Txt variant="subhead" style={styles.flex}>
                      {question}
                    </Txt>
                  </View>
                ))}
                <AskGymPal
                  flat
                  title="Ask GymPal to help with the call"
                  detail="What to ask and what the answers mean"
                  request={{
                    question: `Help me call ${location.name}. How should I ask these, and what should I listen for?`,
                    about: `calling ${location.name}`,
                    // Only the questions: what GymGO hasn't confirmed, so nothing about the gym is passed on as fact.
                    context: `The gym: ${location.name}. GymGO hasn’t confirmed these for a visit at ${timeLabel(visitMinute)}, so they’re questions for the gym (unknown, not no):\n${questions.map((question, index) => `${index + 1}. ${question}`).join('\n')}`,
                  }}
                />
              </Animated.View>
            )}
          </>
        )}
      </View>

      <HoursToday
        visitor={result.access.visitorSchedule}
        staffed={result.access.staffedSchedule}
        member={result.access.memberSchedule}
        date={visitDate}
        minute={visitMinute}
        timezone={location.timezone}
        source={hoursSources(result.access).map((provenance) => (
          <Evidence key={provenance.sources[0]?.evidenceRef ?? provenance.status} provenance={provenance} />
        ))}
      />

      {/* At a glance: not for a gym with none of the three known, where it was a card of "unknown"s the rows below say anyway. */}
      {(price.headline !== '—' || result.rating.average !== null || kit.length > 0) && (
      <View style={styles.facts}>
        {/* What isn't known says so in words, rather than a bare dash or question mark. */}
        {price.headline === '—' ? (
          // "visit price": a gym can publish its memberships (shown above) and still not what one visit costs.
          <Fact icon="money" value="Unknown" caption="visit price" tint={color.maybeInk} unknown />
        ) : (
          <Fact icon="money" value={price.headline} caption={price.caption} tint={price.confirmed ? color.label : color.maybeInk} />
        )}
        <View style={styles.factRule} />
        {result.rating.average === null ? (
          // Not "New": a gym nobody has reviewed here yet may have stood for decades. And not "None yet" where the
          // reviews haven't been read (the limited version has none to read): unknown, as a price no one's found is.
          <Fact icon="star" value={reviewsKnown ? 'None yet' : 'Unknown'} caption="reviews" tint={color.labelSecondary} unknown />
        ) : (
          <Fact
            icon="star"
            value={result.rating.average.toFixed(1)}
            caption={`${result.rating.count} review${result.rating.count === 1 ? '' : 's'}`}
            tint={color.label}
          />
        )}
        <View style={styles.factRule} />
        {kit.length ? (
          <Fact icon="gym" value={String(kit.length)} caption="equipment types" tint={color.label} />
        ) : (
          <Fact icon="gym" value="Unlisted" caption="kit" tint={color.maybeInk} unknown />
        )}
      </View>
      )}

      {dayPass}

      <Membership record={record} />

      {/* The detail, under a few plain headings (a frame later: see `detail`) */}
      {detail && (
      <Animated.View style={styles.folds}>
        <Section title="Visiting">
        <Fold icon="money" title="Prices" summary={price.headline === '—' ? 'Not published' : price.headline === 'Ask' ? 'Ask for the total' : `${price.headline} · ${price.caption}`}>
          {offers
            .filter((assessment) => !isMultiVisitProduct(assessment.offer) && assessment.offer.productType !== 'membership')
            .map((assessment) => {
              const cost = assessment.cost;
              const total = cost.known && cost.totalNonRefundableMinor !== null ? formatMoney(cost.totalNonRefundableMinor) : 'Ask';
              const blocked = assessment.reasons.find((reason) => reason.severity === 'blocking');
              return (
                <View key={assessment.offer.id} style={styles.offer}>
                  <View style={styles.offerHead}>
                    <View style={styles.flex}>
                      <Txt variant="headline">{assessment.offer.label}</Txt>
                      <Txt variant="footnote" color={color.labelSecondary}>
                        {productTypeLabel(assessment.offer.productType)}
                      </Txt>
                    </View>
                    <Txt variant="figure" color={blocked ? color.labelSecondary : color.label}>
                      {total}
                    </Txt>
                  </View>
                  {!cost.known && (
                    <Txt variant="footnote" color={color.maybeInk}>
                      {cost.unknownReasons.join(' ')}
                    </Txt>
                  )}
                  {blocked && (
                    <Txt variant="footnote" color={color.noInk}>
                      {blocked.message}
                    </Txt>
                  )}
                </View>
              );
            })}
          {visitOffers.length === 0 && (
            <Txt variant="subhead" color={color.labelSecondary}>
              This gym doesn’t publish a visit price. Ask when you call.
            </Txt>
          )}
          {deposit && (
            <Txt variant="footnote" color={color.labelSecondary}>
              {deposit}
            </Txt>
          )}
          {longer.length > 0 && (
            <View style={styles.longer}>
              {longer.map((offer) => {
                const membership = describeMembership(offer);
                return (
                  <Txt key={offer.id} variant="footnote" color={color.labelSecondary}>
                    {offer.label}: {offer.baseAmountMinor === null ? 'price unconfirmed' : formatMoney(offer.baseAmountMinor)}
                    {membership
                      ? ` ${membership.billingLabel} · ${membership.minimumTermLabel.toLowerCase()}`
                      : offer.validityDays
                        ? ` for ${offer.validityDays} days`
                        : ''}
                  </Txt>
                );
              })}
            </View>
          )}
          <Evidence provenance={result.offers.bestAvailable?.offer.provenance} age={result.offers.bestAvailable?.freshness.ageDays ?? null} />
          {memberPrices}
        </Fold>

        <JoinGym record={record} />
        <Fold icon="door" title="Getting in" summary={guestHours ? `Guests ${guestHours}` : 'Guest hours not published'}>
          <Hours label="Guests" schedule={result.access.visitorSchedule} highlight />
          <Hours label="Front desk" schedule={result.access.staffedSchedule} />
          <Hours label="Members" schedule={result.access.memberSchedule} />
          <View style={styles.prereqs}>
            <Prereq label="Book ahead" value={record.prerequisites.advanceBookingRequired} />
            <Prereq label="Induction first visit" value={record.prerequisites.inductionRequired} />
            <Prereq label="Photo ID" value={record.prerequisites.photoIdRequired} />
            <Prereq label="Member signs you in" value={record.prerequisites.memberAccompanimentRequired} />
          </View>
          {record.prerequisites.notes.length > 0 && (
            <View style={styles.notes}>
              {record.prerequisites.notes.map((note) => (
                <Txt key={note} variant="footnote" color={color.labelSecondary}>
                  • {note}
                </Txt>
              ))}
            </View>
          )}
          <Evidence provenance={record.prerequisites.provenance} />
          {memberAccess}
        </Fold>

        </Section>

        <Section title="Training here">
          <LinkRow icon="workout" title="Build a workout here" detail="Pick muscles, get a plan for this gym" accessibilityLabel="Build a workout for this gym’s equipment" onPress={onOpenWorkout} />
        <Fold
          icon="gym"
          title="Equipment"
          summary={
            kit.length
              ? kit.slice(0, 3).map((item) => equipmentLabel(item.equipmentTypeId)).join(', ') + (kit.length > 3 ? '…' : '')
              : LIMITED
                ? 'Not published by the gym'
                : 'Not published · see what members say'
          }
          initiallyOpen={result.equipment.matches.length > 0}
        >
          {result.equipment.matches.length > 0 && (
            <View style={styles.kitAsked}>
              {result.equipment.matches.map((match) => (
                <StateGlyphRow
                  key={match.requirement.equipmentTypeId}
                  state={match.state}
                  label={`${equipmentLabel(match.requirement.equipmentTypeId)}${match.requirement.minMaxWeightKg ? ` ${match.requirement.minMaxWeightKg} kg+` : ''}`}
                  detail={match.detail}
                />
              ))}
            </View>
          )}
          <View style={styles.kitGrid}>
            {EQUIPMENT_TYPES.map((type) => {
              const observation = kit.find((item) => item.equipmentTypeId === type.id);
              if (!observation) return null;
              const extra =
                observation.maxWeightKg !== null ? `to ${observation.maxWeightKg} kg` : observation.count !== null ? `×${observation.count}` : null;
              return (
                <View key={type.id} style={styles.kitChip}>
                  <Txt variant="footnote">{type.label}</Txt>
                  {extra && (
                    <Txt variant="footnote" color={color.labelSecondary}>
                      {extra}
                    </Txt>
                  )}
                </View>
              );
            })}
          </View>
          {kit.length === 0 && (
            <Txt variant="subhead" color={color.labelSecondary}>
              This gym doesn’t publish its equipment list.
            </Txt>
          )}
          {record.equipment[0] && <Evidence provenance={record.equipment[0].provenance} />}
          {memberKit}
        </Fold>

        {classes ? (
          <Fold icon="calendar" title="Classes" summary={classes.summary}>
            {classes.node}
          </Fold>
        ) : null}

        {workoutFit ? (
          <Fold icon="workout" title="Can I do my workout here?" summary="Checks your saved workouts">
            {workoutFit}
          </Fold>
        ) : null}

        </Section>

        {(collect || busy) && (
          <Section title="When you’re there">
            {collect}
            {busy}
          </Section>
        )}

        {/* What people say of it, here and elsewhere, and what you keep on it. */}
        <Section title="Reviews and notes">
        <Fold
          icon="star"
          title="Reviews"
          summary={result.rating.count ? `${ratingShort(result.rating.average)} from ${result.rating.count}` : LIMITED ? 'On Google and Apple Maps' : reviewsKnown ? 'None yet' : 'Unknown'}
          spokenSummary={result.rating.count && result.rating.average !== null ? `${result.rating.average.toFixed(1)} out of 5, from ${result.rating.count} review${result.rating.count === 1 ? '' : 's'}` : undefined}
        >
          {reviews}
        </Fold>

        {!location.isDemoData && <LinkRow icon="google" title="See it on Google" detail="Ratings, reviews and photos on Google" accessibilityLabel="See this gym on Google Maps" onPress={onOpenGoogle} />}
        {notes}
        </Section>

        <Section title="The place">
          {address.length > 0 && <InfoRow icon="pin" title="Address" lines={address} />}
          {place}
        {(record.amenities.length > 0 || (location.activities?.length ?? 0) > 0 || location.email) && (
          <Fold icon="facilities" title="Facilities & more" summary={facilitiesSummary(record)}>
            {record.amenities.length > 0 && (
              <View style={styles.kitGrid}>
                {record.amenities.map((amenity) => (
                  <View
                    key={amenity.id}
                    style={[styles.kitChip, styles.markChip, { backgroundColor: amenity.present === 'yes' ? color.goodTint : color.noTint }]}
                    accessible
                    accessibilityLabel={`${amenityLabel(amenity.amenityId)}: ${amenity.present === 'yes' ? 'yes' : 'no'}`}
                  >
                    <Icon name={amenity.present === 'yes' ? 'check' : 'close'} size={12} color={amenity.present === 'yes' ? color.goodInk : color.noInk} />
                    <Txt variant="footnote" color={amenity.present === 'yes' ? color.goodInk : color.noInk}>
                      {amenityLabel(amenity.amenityId)}
                    </Txt>
                  </View>
                ))}
              </View>
            )}
            {(location.activities?.length ?? 0) > 0 && (
              <Txt variant="subhead">
                Also listed: {location.activities!.join(', ')}
              </Txt>
            )}
            {!!location.email && (
              <Pressable
                onPress={() => void Linking.openURL(`mailto:${location.email}`).catch(() => setNotice('No mail app to open.'))}
                accessibilityRole="link"
                accessibilityLabel={`Email ${location.email}`}
                hitSlop={6}
              >
                <View style={styles.mailRow}>
                  <Icon name="mail" size={15} color={color.brand} />
                  <Txt variant="subhead" color={color.brand}>
                    {location.email}
                  </Txt>
                </View>
              </Pressable>
            )}
            <Txt variant="footnote" color={color.labelSecondary}>
              From OpenStreetMap volunteers and not checked by GymGO. Anything not listed is unknown.
            </Txt>
            <Evidence provenance={record.amenities[0]?.provenance ?? location.provenance} />
          </Fold>
        )}
        </Section>

        {(owner || sources.length > 0) && (
        <Section title="About this page">
        {sources.length > 0 && (
          <Fold icon="book" title="Where this comes from" summary={`${sources.length} source${sources.length === 1 ? '' : 's'}, all linked`}>
            <Sources sources={sources} mappedOn={location.mappedOn} />
            {memberStatus}
          </Fold>
        )}
        {owner}
        </Section>
        )}
      </Animated.View>
      )}

      {/* Wherever a brand's logo shows, its credit does too. */}
      <View style={styles.logoCredit}>
        <LogoCredit location={location} />
      </View>

      {location.isDemoData && (
        <Txt variant="caption" color={color.labelSecondary} style={styles.demo}>
          Demo listing. This gym, its prices and hours are made up for testing.
        </Txt>
      )}
    </View>
  );
}

/** Where the day's hours were read, each page once. */
function hoursSources({ visitorSchedule, staffedSchedule, memberSchedule }: GymSearchResult['access']): Provenance[] {
  const known = [visitorSchedule, staffedSchedule, memberSchedule].flatMap((schedule) => (schedule && schedule.provenance.status !== 'unknown' ? [schedule.provenance] : []));
  return [...new Map(known.map((provenance) => [provenance.sources[0]?.evidenceRef ?? provenance.status, provenance])).values()];
}

/** A heading over a card of rows. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt variant="section" color={color.labelSecondary} accessibilityRole="header" level={2} style={styles.sectionName}>
        {title}
      </Txt>
      <FoldGroup>{children}</FoldGroup>
    </View>
  );
}

function Fact({ icon, value, caption, tint, unknown = false }: { icon: IconName; value: string; caption: string; tint: string; unknown?: boolean }) {
  return (
    <View style={styles.fact}>
      <View style={styles.factIcon}>
        <Icon name={icon} size={18} color={color.brand} />
      </View>
      {/* A word in place of a figure, as tall as one, so the three tiles line up. */}
      <Txt variant={unknown ? 'subhead' : 'figure'} color={tint} numberOfLines={1} style={unknown && [face('semibold'), styles.factWord]}>
        {value}
      </Txt>
      <Txt variant="caption" color={color.labelSecondary} numberOfLines={2} hyphens style={styles.factCaption}>
        {caption}
      </Txt>
    </View>
  );
}

function Hours({ label, schedule, highlight = false }: { label: string; schedule: AccessSchedule | null; highlight?: boolean }) {
  const lines = schedule ? summariseWeek(schedule) : ['Not confirmed'];
  return (
    <View style={styles.hours}>
      <Txt variant="subhead" color={highlight ? color.label : color.labelSecondary} style={[styles.hoursLabel, highlight && styles.bold]}>
        {label}
      </Txt>
      <View style={styles.flex}>
        {lines.map((line) => (
          <Txt key={line} variant="subhead" color={highlight ? color.label : color.labelSecondary}>
            {line}
          </Txt>
        ))}
      </View>
    </View>
  );
}

function Prereq({ label, value }: { label: string; value: Tri }) {
  const text = value === 'yes' ? 'Yes' : value === 'no' ? 'No' : 'Not known';
  const ink = value === 'unknown' ? color.maybeInk : color.label;
  return (
    <View style={styles.prereq}>
      <Txt variant="footnote" color={color.labelSecondary}>
        {label}
      </Txt>
      <Txt variant="footnote" color={ink} style={styles.bold}>
        {text}
      </Txt>
    </View>
  );
}

/** One line saying where a fact came from and when, linking to the page. */
/** "Pool, step-free · Yoga · email": what the facilities fold holds. */
function facilitiesSummary(record: GymSearchResult['record']): string {
  const yes = record.amenities.filter((item) => item.present === 'yes').map((item) => amenityLabel(item.amenityId));
  const parts = [yes.slice(0, 2).join(', '), record.location.activities?.slice(0, 2).join(', '), record.location.email ? 'email' : null];
  return parts.filter(Boolean).join(' · ') || 'What the map lists';
}

function Evidence({ provenance, age }: { provenance: Provenance | undefined; age?: number | null }) {
  if (!provenance || provenance.status === 'unknown') return null;
  const first = provenance.sources[0];
  const ageDays = age ?? (first ? Math.max(0, Math.floor((Date.now() - Date.parse(first.checkedAt)) / 86_400_000)) : null);
  const text = `${first?.label ?? sourceLabel(provenance.status)} · ${checkedAgo(ageDays)}`;
  const url = first?.evidenceRef?.startsWith('https://') ? first.evidenceRef : null;
  if (!url) {
    return (
      <Txt variant="caption" color={color.labelSecondary}>
        {text}
      </Txt>
    );
  }
  return (
    <Pressable onPress={() => openPage(url)} accessibilityRole="link" hitSlop={6}>
      <Txt variant="caption" color={color.brand}>
        {text} ↗
      </Txt>
    </Pressable>
  );
}

type Source = GymSearchResult['record']['location']['provenance']['sources'][number];

/**
 * Every source behind this listing, once each. For real gyms that is the
 * operator's own pages and OpenStreetMap, whose licence asks for the credit.
 */
function sourcesOf(record: GymSearchResult['record']): Source[] {
  if (record.location.isDemoData) return [];
  const all = [
    record.location.provenance,
    record.prerequisites.provenance,
    ...record.schedules.map((item) => item.provenance),
    ...record.offers.map((item) => item.provenance),
    ...record.equipment.map((item) => item.provenance),
  ].flatMap((provenance) => provenance.sources);
  return [...new Map(all.filter((source) => source.evidenceRef).map((source) => [source.evidenceRef, source])).values()];
}

function Sources({ sources, mappedOn }: { sources: Source[]; mappedOn?: string }) {
  return (
    <View>
      {sources.map((source) => (
        <Pressable
          key={source.evidenceRef}
          onPress={() => openPage(source.evidenceRef!)}
          accessibilityRole="link"
          style={styles.sourceRow}
        >
          <Txt variant="subhead" color={color.brand} style={styles.flex}>
            {source.label}
          </Txt>
          <Txt variant="caption" color={color.labelSecondary}>
            Read {new Date(source.checkedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
          </Txt>
        </Pressable>
      ))}
      {mappedOn ? (
        <Txt variant="caption" color={color.labelSecondary} style={styles.sourceNote}>
          Put on OpenStreetMap around {new Date(`${mappedOn}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. It may have opened before that.
        </Txt>
      ) : null}
      <Txt variant="caption" color={color.labelSecondary} style={styles.sourceNote}>
        Details the gym hasn’t published are marked unknown. Map data © OpenStreetMap contributors, ODbL.
        None of this was supplied by the gym.
      </Txt>
    </View>
  );
}

/** The card's Add to Compare: on at once, the change following as a transition, as Save does (below). */
function CompareToggle({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  const [onNow, show] = useOptimistic(on);
  return (
    <RoundToggle
      icon="compare"
      on={onNow}
      label={onNow ? 'Remove from Compare' : 'Add to Compare'}
      onPress={() =>
        startTransition(() => {
          show(!onNow);
          onToggle();
        })
      }
    />
  );
}

/**
 * The card's Save. It shows its new state at once (useOptimistic, in this small part alone, so only it is drawn
 * straight away), and the save follows as a transition React can pause: the saved list is the whole app's, so saving
 * redraws most of it, which held the button back by over a quarter of a second with the CPU slowed.
 */
function SaveAction({ saved, onToggle }: { saved: boolean; onToggle?: () => void }) {
  const [savedNow, showSaved] = useOptimistic(saved);
  return (
    <ActionButton
      icon={savedNow ? 'saved' : 'save'}
      label={savedNow ? 'Saved' : 'Save'}
      on={savedNow}
      onPress={() => {
        if (!savedNow) haptic.success();
        startTransition(() => {
          showSaved(!savedNow);
          onToggle?.();
        });
      }}
    />
  );
}

const styles = themed(() => StyleSheet.create({
  // One gap between every block on the card, so the pieces passed in (collecting, busy, a day pass) sit like the rest.
  wrap: { paddingHorizontal: space[4], paddingBottom: space[8], gap: space[3] },
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  bold: face('semibold'),

  headerBar: {
    paddingHorizontal: space[4],
    paddingBottom: space[2],
  },
  // The strip fades out below the name, not under it (in a browser; see Glass's `fade`).
  stripReach: { bottom: -GLASS_FADE },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingTop: space[1] },
  headerText: { flex: 1, gap: 2 },
  headerTop: { alignItems: 'center', marginBottom: space[2] },

  actions: { flexDirection: 'row', gap: space[2] },

  notice: {
    flexDirection: 'row',
    gap: space[2],
    alignItems: 'flex-start',
    padding: space[3],
    borderRadius: radius.md,
    backgroundColor: color.brandTint,
  },

  verdict: { padding: space[4], borderRadius: radius.xl, borderCurve: 'continuous', gap: space[3] },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  verdictIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reasons: { gap: space[2] },
  // What to ask, opening under the answer it's for.
  askButton: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 44, marginBottom: -space[2], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.separator },
  ask: { gap: space[2] },
  askRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2] },
  askNumber: { width: 20 },
  reason: { flexDirection: 'row', gap: space[2], alignItems: 'flex-start' },
  bullet: { width: 5, height: 5, borderRadius: 3, marginTop: 7 },

  // One card in three parts, as Profile's and Progress's figures are.
  facts: { flexDirection: 'row', alignItems: 'center', paddingVertical: space[3], borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: color.cardGlass, ...shadow.plate },
  factRule: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: space[2], backgroundColor: color.separator },
  fact: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: space[1] },
  factIcon: { height: 24, marginBottom: 3, alignItems: 'center', justifyContent: 'center' },
  // A word as tall as a figure's line, at any text size, so the three captions line up.
  factWord: { lineHeight: type.figure.lineHeight },
  factCaption: { textAlign: 'center' },

  mailRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  folds: { gap: space[5], marginTop: space[2] },
  section: { gap: space[2] },
  sectionName: { marginLeft: space[4] },

  offer: { gap: 4 },
  offerHead: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  longer: { gap: 4, paddingTop: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.separator },

  hours: { flexDirection: 'row', gap: space[3] },
  hoursLabel: { width: 84 },
  prereqs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space[2],
    paddingTop: space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.separator,
  },
  prereq: {
    width: '48%',
    padding: space[2],
    borderRadius: radius.sm,
    backgroundColor: color.groupedBackground,
    gap: 1,
  },

  kitAsked: { gap: space[2], paddingBottom: space[3], borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.separator },
  kitGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  markChip: { alignItems: 'center', gap: 4 },
  kitChip: {
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.groupedBackground,
  },

  demo: { textAlign: 'center', marginTop: space[3] },
  notes: { gap: 4, marginTop: space[3] },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[2] },
  sourceNote: { marginTop: space[2] },
  logoCredit: {},
}));
