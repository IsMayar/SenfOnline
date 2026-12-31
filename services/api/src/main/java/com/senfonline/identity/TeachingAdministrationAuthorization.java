package com.senfonline.identity;

import java.util.UUID;

/** Narrow staff authorization boundary. All lock, authorize and consume calls occur in the domain transaction. */
public interface TeachingAdministrationAuthorization {
    void lockParticipants(UUID actor, UUID applicant);
    UUID authorizedFactor(UUID actor, UUID session);
    boolean consumeFreshCode(UUID actor, UUID sessionFactor, String code);
    boolean eligibleSyntheticApplicant(UUID applicant);
    void recordDecision(UUID actor, boolean approved);
    UUID authorizedCourseReviewFactor(UUID actor, UUID session);
    UUID authorizedActivationFactor(UUID actor, UUID session);
    String eligibleActivationDisplayName(UUID applicant);
    boolean grantSyntheticTeacherRole(UUID actor, UUID applicant);
    void revokeSyntheticTeacherRole(UUID actor, UUID applicant);
    void recordActivation(UUID actor, boolean activated);
}
