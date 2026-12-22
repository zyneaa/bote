-- Only the numeric part of an NRC is used for voter identity. Strip any legacy
-- stored NRC down to its digits so display and stored values match the input format.
UPDATE students SET nrc = regexp_replace(nrc, '\D', '', 'g')
WHERE nrc ~ '\D';
