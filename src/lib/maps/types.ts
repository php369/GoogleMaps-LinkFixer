export type InputClassification =
  | "VALID_SHORT_MAPS_URL"
  | "VALID_FULL_MAPS_URL"
  | "VALID_LEGACY_MAPS_URL"
  | "INVALID_URL"
  | "UNSUPPORTED_DOMAIN"
  | "NON_MAPS_GOOGLE_URL"
  | "MALFORMED_URL"
  | "UNRESOLVABLE_SHORT_LINK"
  | "UNVERIFIED_DESTINATION";

export type DestinationType =
  | "place"
  | "directions"
  | "search"
  | "coordinates"
  | "other";

export type DestinationVerificationStatus =
  | "verified"
  | "accepted_unverified"
  | "incomplete"
  | "unverified";

export type ResolutionKind = "resolved" | "direct";

export type ErrorCode =
  | "INVALID_URL"
  | "UNSUPPORTED_DOMAIN"
  | "NOT_A_MAPS_URL"
  | "SHORT_LINK_NOT_FOUND"
  | "GOOGLE_ACCESS_DENIED"
  | "REDIRECT_SECURITY_REJECTED"
  | "REDIRECT_LOOP"
  | "TOO_MANY_REDIRECTS"
  | "TIMEOUT"
  | "DESTINATION_UNVERIFIED"
  | "RATE_LIMITED"
  | "UNEXPECTED_RESPONSE"
  | "PAYLOAD_TOO_LARGE"
  | "RESOLUTION_FAILED";

export interface ExtractedDestination {
  type: DestinationType;
  verificationStatus: DestinationVerificationStatus;
  placeVerificationNote: string;
  placeId?: string;
  placeIds?: string[];
  cid?: string;
  ftid?: string;
  coordinates?: {
    lat: number;
    lng: number;
    zoom?: number;
  };
  query?: string;
  placeName?: string;
  directions?: {
    origin?: string;
    destination?: string;
    travelMode?: string;
  };
  strippedTrackingParams: string[];
}

export interface PipelineStageResult<T = unknown> {
  stage:
    | "input_validation"
    | "url_parsing"
    | "hostname_validation"
    | "classification"
    | "short_link_resolution"
    | "redirect_validation"
    | "destination_validation"
    | "destination_identification"
    | "direct_url_generation"
    | "output_verification";
  passed: boolean;
  detail?: string;
  data?: T;
}

export interface FixSuccessResult {
  success: true;
  classification: Extract<
    InputClassification,
    "VALID_SHORT_MAPS_URL" | "VALID_FULL_MAPS_URL" | "VALID_LEGACY_MAPS_URL"
  >;
  resolutionKind: ResolutionKind;
  originalUrl: string;
  resolvedUrl: string;
  directUrl: string;
  destinationType: DestinationType;
  verificationStatus: DestinationVerificationStatus;
  placeVerificationNote: string;
  extracted: ExtractedDestination;
  redirectCount: number;
  stages: PipelineStageResult[];
}

export interface FixErrorResult {
  success: false;
  classification: InputClassification;
  error: {
    code: ErrorCode;
    message: string;
    suggestion?: string;
  };
  stages: PipelineStageResult[];
}

export type FixResult = FixSuccessResult | FixErrorResult;

export interface HttpResponseData {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  body: string;
}

export type SafeHttpFetcher = (
  url: URL,
  signal: AbortSignal
) => Promise<HttpResponseData>;

export type DnsResolver = (hostname: string) => Promise<string[]>;
