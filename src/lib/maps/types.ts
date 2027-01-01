export type InputClassification =
  | "VALID_SHORT_MAPS_URL"
  | "VALID_FULL_MAPS_URL"
  | "VALID_LEGACY_MAPS_URL"
  | "VALID_APPLE_MAPS_URL"
  | "VALID_SHORT_APPLE_MAPS_URL"
  | "INVALID_URL"
  | "UNSUPPORTED_DOMAIN"
  | "NON_MAPS_GOOGLE_URL"
  | "MALFORMED_URL"
  | "UNRESOLVABLE_SHORT_LINK"
  | "UNVERIFIED_DESTINATION";

export type SourceMapProvider = "google" | "apple";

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

export type CoordinateSource =
  | "data_pin"
  | "query_param"
  | "ll_param"
  | "apple_coordinate"
  | "apple_sll"
  | "map_center"
  | "viewpoint_param"
  | "dms_path"
  | "decimal_path"
  | "directions_endpoint"
  | "viewport_at";

export interface DestinationCoordinates {
  lat: number;
  lng: number;
  latText: string;
  lngText: string;
  source: CoordinateSource;
  zoom?: number;
  precisionDecimals?: number;
  precisionLabel?: string;
}

export type AppleMapsGenerationResult =
  | {
      supported: true;
      url: string;
      kind: "place" | "search" | "directions";
      note: string;
    }
  | {
      supported: false;
      reason: string;
    };

export type PlusCodeResult =
  | {
      supported: true;
      code: string;
      codeLength: number;
      areaDescription: string;
      note: string;
    }
  | {
      supported: false;
      reason: string;
    };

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
  /**
   * Verified destination coordinates (e.g. !3d!4d pin, q=lat,lng, DMS/decimal path pin, directions endpoint).
   * Viewport-only /@lat,lng, map_action=map center=, and query-biased ll= coordinates are NEVER placed here.
   */
  coordinates?: DestinationCoordinates;
  /**
   * Map camera/viewport center from /@lat,lng,zoom, center=, or search/place-biased ll= when present.
   * Used only for display context or Apple Maps search bias—never as pin coordinates or Plus Code input.
   */
  viewportCoordinates?: DestinationCoordinates;
  query?: string;
  placeName?: string;
  address?: string;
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
  sourceProvider: SourceMapProvider;
  classification: Extract<
    InputClassification,
    | "VALID_SHORT_MAPS_URL"
    | "VALID_FULL_MAPS_URL"
    | "VALID_LEGACY_MAPS_URL"
    | "VALID_APPLE_MAPS_URL"
    | "VALID_SHORT_APPLE_MAPS_URL"
  >;
  resolutionKind: ResolutionKind;
  originalUrl: string;
  resolvedUrl: string;
  directUrl: string;
  destinationType: DestinationType;
  verificationStatus: DestinationVerificationStatus;
  placeVerificationNote: string;
  extracted: ExtractedDestination;
  appleMaps: AppleMapsGenerationResult;
  plusCode: PlusCodeResult;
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
