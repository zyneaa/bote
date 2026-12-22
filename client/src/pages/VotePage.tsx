import Ballot, { SELECTION_CATS, SINGER_CATS } from "./Ballot";

/** Combined voting ballot: every votable category in one page. Sign in to cast. */
export default function VotePage() {
  return (
    <Ballot
      heading="Ballot"
      ticker="UCSM FRESHER WELCOME 2026-2027 · VOTING · TAP A CARD TO CAST"
      cats={[...SELECTION_CATS, ...SINGER_CATS]}
      performances
    />
  );
}
