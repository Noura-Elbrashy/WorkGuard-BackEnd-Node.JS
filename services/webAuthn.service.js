// // services/webAuthn.service.js
// //
// // WebAuthnService
// // │
// // ├── Configuration
// // ├── Validation Helpers
// // ├── Redis Challenge Helpers
// // ├── Credential Helpers
// // ├── Registration
// // └── Authentication
// //
// // Public API (unchanged):
// //   generateRegistrationOptions(tenantId, device)
// //   verifyRegistration(tenantId, device, registrationResponse)
// //   generateAuthenticationOptions(tenantId, device)
// //   verifyAuthentication(tenantId, device, authenticationResponse)

// const {
//   generateRegistrationOptions,
//   verifyRegistrationResponse,
//   generateAuthenticationOptions,
//   verifyAuthenticationResponse,
// } = require('@simplewebauthn/server');

// const Device = require('../models/Device');

// const cache = require('./cacheService');
// const cacheKeys = require('./cacheKeys');

// class WebAuthnService {
//   // ===============================
//   // Configuration
//   // ===============================
//   constructor() {
//     // Relying Party config (from env)
//     this.rpName = process.env.WEBAUTHN_RP_NAME;
//     this.rpID = process.env.WEBAUTHN_RP_ID;
//     this.origin = process.env.WEBAUTHN_ORIGIN;

//     // Challenge TTLs (Redis, seconds)
//     this.registrationChallengeTTL = 60;
//     this.authenticationChallengeTTL = 60;

//     this.authenticationSessionTTL = 60;

//     // WebAuthn ceremony options
//     this.challengeTimeoutMs = 60000;
//     this.attestationType = 'none';
//     this.userVerificationRequirement = 'required';
//     this.residentKeyRequirement = 'preferred';
//     this.supportedAlgorithmIDs = [-7, -257];

//     // Stored credential schema version
//     this.credentialVersion = 1;
//   }

//   ensureConfigIsValid() {
//     if (!this.rpName) throw new Error('WEBAUTHN_RP_NAME is missing');
//     if (!this.rpID) throw new Error('WEBAUTHN_RP_ID is missing');
//     if (!this.origin) throw new Error('WEBAUTHN_ORIGIN is missing');
//   }

//   // ===============================
//   // Validation Helpers
//   // ===============================
//   ensureDeviceIsEligible(device) {
//     if (!device) throw new Error('Device not found');
//     if (!device.approved) throw new Error('Device is not approved');
//     if (!device.isActive) throw new Error('Device is inactive');
//   }

//   ensureDeviceCanRegister(device) {
//     this.ensureDeviceIsEligible(device);

//     if (this.hasCredential(device)) {
//       throw new Error('Device is already registered');
//     }
//   }

//   ensureDeviceCanAuthenticate(device) {
//     this.ensureDeviceIsEligible(device);

//     if (!this.hasCredential(device)) {
//       throw new Error('Device is not registered');
//     }
//   }

//   // ===============================
//   // Redis Challenge Helpers
//   // ===============================
//   async saveRegistrationChallenge(tenantId, deviceId, challenge) {
//     await cache.set(
//       cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId),
//       challenge,
//       this.registrationChallengeTTL
//     );
//   }

//   async getRegistrationChallenge(tenantId, deviceId) {
//     return cache.get(
//       cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId)
//     );
//   }

//   async clearRegistrationChallenge(tenantId, deviceId) {
//     await cache.del(
//       cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId)
//     );
//   }

//   async saveAuthenticationChallenge(tenantId, deviceId, challenge) {
//     await cache.set(
//       cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId),
//       challenge,
//       this.authenticationChallengeTTL
//     );
//   }

//   async getAuthenticationChallenge(tenantId, deviceId) {
//     return cache.get(
//       cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId)
//     );
//   }

//   async clearAuthenticationChallenge(tenantId, deviceId) {
//     await cache.del(
//       cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId)
//     );
//   }


//   // ===============================
// // Authentication Session Helpers
// // ===============================

// async saveAuthenticationSession(tenantId, userId, deviceId) {
//   await cache.set(
//     cacheKeys.webauthnAuthenticationSession(
//       tenantId.toString(),
//       userId.toString()
//     ),
//     {
//          userId: userId.toString(),
//     deviceId,
//     verifiedAt: new Date().toISOString(),
//     },
//     this.authenticationSessionTTL
//   );
// }

// async getAuthenticationSession(tenantId, userId) {
//   return cache.get(
//     cacheKeys.webauthnAuthenticationSession(
//       tenantId.toString(),
//       userId.toString()
//     )
//   );
// }

// async clearAuthenticationSession(tenantId, userId) {
//   await cache.del(
//     cacheKeys.webauthnAuthenticationSession(
//       tenantId.toString(),
//       userId.toString()
//     )
//   );
// }
//   // ===============================
//   // Credential Helpers
//   // ===============================

//   // Predicate — does this device already have a stored credential?
//   hasCredential(device) {
//     return !!(
//       device &&
//       device.webauthn &&
//       device.webauthn.credentialId &&
//       device.webauthn.publicKey
//     );
//   }

//   // Mongo(device.webauthn) → WebAuthn credential object.
//   // The ONLY place that decodes the stored public key back into bytes.
//   deserializeCredential(device) {
//     const { webauthn } = device;

//     return {
//       id: webauthn.credentialId,
//       publicKey: new Uint8Array(Buffer.from(webauthn.publicKey, 'base64')),
//       counter: webauthn.counter,
//       transports: webauthn.transports || [],
//     };
//   }

//   // SimpleWebAuthn registrationInfo.credential → Mongo(device.webauthn) shape.
//   // The ONLY place that encodes the raw public key bytes into storage.
//   serializeCredential(credential, transports = []) {
//     return {
//       credentialId: credential.id,
//       publicKey: Buffer.from(credential.publicKey).toString('base64'),
//       counter: credential.counter,
//       transports,
//       version: this.credentialVersion,
//       registeredAt: new Date(),
//       lastUsedAt: new Date(),
//     };
//   }

//   // Builds the allowCredentials entry used during authentication options.
//   buildAllowCredential(device) {
//     return {
//       id: device.webauthn.credentialId,
//       transports: device.webauthn.transports || [],
//     };
//   }

//   // ===============================
//   // Persistence Helpers
//   // ===============================
//   async saveCredential(device, credential, transports) {
//     device.webauthn = this.serializeCredential(credential, transports);
//     return device.save();
//   }

//   async updateCredentialCounter(device, counter) {
//     device.webauthn.counter = counter;
//     device.webauthn.lastUsedAt = new Date();
//     device.markModified('webauthn');
//     return device.save();
//   }

// //   async touchCredential(device) {
// //     device.webauthn.lastUsedAt = new Date();
// //     device.markModified('webauthn');
// //     return device.save();
// //   }

//   // ===============================
//   // Registration
//   // ===============================
//   async generateRegistrationOptions(tenantId, device) {
//     this.ensureConfigIsValid();
//     this.ensureDeviceCanRegister(device);

//     const options = await generateRegistrationOptions({
//       rpName: this.rpName,
//       rpID: this.rpID,
//     //   userID: device.deviceId,
//     userID: Buffer.from(device.deviceId),
//       userName: device.deviceId,
//       userDisplayName: device.deviceId,
//       timeout: this.challengeTimeoutMs,
//       attestationType: this.attestationType,
//       authenticatorSelection: {
//         residentKey: this.residentKeyRequirement,
//         userVerification: this.userVerificationRequirement,
//       },
//       supportedAlgorithmIDs: this.supportedAlgorithmIDs,
//     });

//     await this.saveRegistrationChallenge(tenantId, device.deviceId, options.challenge);

//     return options;
//   }

//   async verifyRegistration(tenantId, device, registrationResponse) {
//     this.ensureConfigIsValid();
//     this.ensureDeviceCanRegister(device);

//     const expectedChallenge = await this.getRegistrationChallenge(tenantId, device.deviceId);

//     if (!expectedChallenge) {
//       throw new Error('Registration challenge expired');
//     }

//     let verification;

//     try {
//       verification = await verifyRegistrationResponse({
//         response: registrationResponse,
//         expectedChallenge,
//         expectedOrigin: this.origin,
//         expectedRPID: this.rpID,
//         requireUserVerification: true,
//       });
//     } catch (error) {
//       await this.clearRegistrationChallenge(tenantId, device.deviceId);
//       throw error;
//     }

//     const { verified, registrationInfo } = verification;

//     if (!verified || !registrationInfo) {
//       await this.clearRegistrationChallenge(tenantId, device.deviceId);
//       throw new Error('Registration verification failed');
//     }

//     const transports = registrationResponse.response?.transports || [];

//     await this.saveCredential(device, registrationInfo.credential, transports);
//     await this.clearRegistrationChallenge(tenantId, device.deviceId);

//     return {
//       verified: true,
//     };
//   }

//   // ===============================
//   // Authentication
//   // ===============================
//   async generateAuthenticationOptions(tenantId, device) {
//     this.ensureConfigIsValid();
//     this.ensureDeviceCanAuthenticate(device);

//     const options = await generateAuthenticationOptions({
//       rpID: this.rpID,
//       timeout: this.challengeTimeoutMs,
//       allowCredentials: [this.buildAllowCredential(device)],
//       userVerification: this.userVerificationRequirement,
//     });

//     await this.saveAuthenticationChallenge(tenantId, device.deviceId, options.challenge);

//     return options;
//   }

//   async verifyAuthentication(tenantId, device, authenticationResponse) {
//     this.ensureConfigIsValid();
//     this.ensureDeviceCanAuthenticate(device);

//     const expectedChallenge = await this.getAuthenticationChallenge(tenantId, device.deviceId);

//     if (!expectedChallenge) {
//       throw new Error('Authentication challenge expired');
//     }

//     const credential = this.deserializeCredential(device);

//     let verification;

//     try {
//       verification = await verifyAuthenticationResponse({
//         response: authenticationResponse,
//         expectedChallenge,
//         expectedOrigin: this.origin,
//         expectedRPID: this.rpID,
//         credential,
//         requireUserVerification: true,
//       });
//     } catch (error) {
//       await this.clearAuthenticationChallenge(tenantId, device.deviceId);
//       throw error;
//     }

//     const { verified, authenticationInfo } = verification;

//     if (!verified) {
//       await this.clearAuthenticationChallenge(tenantId, device.deviceId);
//       throw new Error('Authentication verification failed');
//     }

//     await this.updateCredentialCounter(device, authenticationInfo.newCounter);
//    await this.saveAuthenticationSession(
//     tenantId,
//     device.user,
//     device.deviceId
// );

// await this.clearAuthenticationChallenge(
//     tenantId,
//     device.deviceId
// );

// return {
//     verified: true
// };
//   }
// }




// module.exports = new WebAuthnService();


// services/webAuthn.service.js
//
// WebAuthnService
// │
// ├── Configuration
// ├── Validation Helpers
// ├── Redis Challenge Helpers
// ├── Credential Helpers
// ├── Registration
// └── Authentication
//
// Public API:
//   generateRegistrationOptions(tenantId, device)
//   verifyRegistration(tenantId, device, registrationResponse, origin)
//   generateAuthenticationOptions(tenantId, device)
//   verifyAuthentication(tenantId, device, authenticationResponse, origin)
//
// ⚠️ Origin is NOT read from a static env var anymore.
// Tenant frontends live on many different subdomains
// (workguard-<tenant>.mokamu.com), so there is no single
// fixed origin. Each verify call receives the request's
// actual Origin header and validates it against the same
// allowlist used by CORS (config/cors.js) — single source
// of truth for "which origins are ours".

const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require('@simplewebauthn/server');

const Device = require('../models/Device');

const cache = require('./cacheService');
const cacheKeys = require('./cacheKeys');

const { isOriginAllowed } = require('../config/cors');

class WebAuthnService {
  // ===============================
  // Configuration
  // ===============================
  constructor() {
    // Relying Party config (from env)
    this.rpName = process.env.WEBAUTHN_RP_NAME;
    this.rpID = process.env.WEBAUTHN_RP_ID;

    // Challenge TTLs (Redis, seconds)
    this.registrationChallengeTTL = 60;
    this.authenticationChallengeTTL = 60;

    this.authenticationSessionTTL = 60;

    // WebAuthn ceremony options
    this.challengeTimeoutMs = 60000;
    this.attestationType = 'none';
    this.userVerificationRequirement = 'required';
    this.residentKeyRequirement = 'preferred';
    this.supportedAlgorithmIDs = [-7, -257];

    // Stored credential schema version
    this.credentialVersion = 1;
  }

  ensureConfigIsValid() {
    if (!this.rpName) throw new Error('WEBAUTHN_RP_NAME is missing');
    if (!this.rpID) throw new Error('WEBAUTHN_RP_ID is missing');
  }

  // ===============================
  // Origin Resolution
  // ===============================
  //
  // Validates the request's Origin header against the same
  // allowlist used for CORS, and returns it for use as
  // expectedOrigin in the WebAuthn verification call.
  //
  // Rejects (rather than silently allowing) missing origins —
  // unlike CORS, a WebAuthn ceremony always originates from a
  // real browser context, so a missing Origin is suspicious here.
  resolveExpectedOrigin(origin) {
    if (!origin) {
      throw new Error('Origin header is required for WebAuthn verification');
    }

    if (!isOriginAllowed(origin)) {
      throw new Error('Origin is not allowed for WebAuthn verification');
    }

    return origin;
  }

  // ===============================
  // Validation Helpers
  // ===============================
  ensureDeviceIsEligible(device) {
    if (!device) throw new Error('Device not found');
    if (!device.approved) throw new Error('Device is not approved');
    if (!device.isActive) throw new Error('Device is inactive');
  }

  ensureDeviceCanRegister(device) {
    this.ensureDeviceIsEligible(device);

    if (this.hasCredential(device)) {
      throw new Error('Device is already registered');
    }
  }

  ensureDeviceCanAuthenticate(device) {
    this.ensureDeviceIsEligible(device);

    if (!this.hasCredential(device)) {
      throw new Error('Device is not registered');
    }
  }

  // ===============================
  // Redis Challenge Helpers
  // ===============================
  async saveRegistrationChallenge(tenantId, deviceId, challenge) {
    await cache.set(
      cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId),
      challenge,
      this.registrationChallengeTTL
    );
  }

  async getRegistrationChallenge(tenantId, deviceId) {
    return cache.get(
      cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId)
    );
  }

  async clearRegistrationChallenge(tenantId, deviceId) {
    await cache.del(
      cacheKeys.webauthnRegistrationChallenge(tenantId.toString(), deviceId)
    );
  }

  async saveAuthenticationChallenge(tenantId, deviceId, challenge) {
    await cache.set(
      cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId),
      challenge,
      this.authenticationChallengeTTL
    );
  }

  async getAuthenticationChallenge(tenantId, deviceId) {
    return cache.get(
      cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId)
    );
  }

  async clearAuthenticationChallenge(tenantId, deviceId) {
    await cache.del(
      cacheKeys.webauthnAuthenticationChallenge(tenantId.toString(), deviceId)
    );
  }


  // ===============================
// Authentication Session Helpers
// ===============================

async saveAuthenticationSession(tenantId, userId, deviceId) {
  await cache.set(
    cacheKeys.webauthnAuthenticationSession(
      tenantId.toString(),
      userId.toString()
    ),
    {
         userId: userId.toString(),
    deviceId,
    verifiedAt: new Date().toISOString(),
    },
    this.authenticationSessionTTL
  );
}

async getAuthenticationSession(tenantId, userId) {
  return cache.get(
    cacheKeys.webauthnAuthenticationSession(
      tenantId.toString(),
      userId.toString()
    )
  );
}

async clearAuthenticationSession(tenantId, userId) {
  await cache.del(
    cacheKeys.webauthnAuthenticationSession(
      tenantId.toString(),
      userId.toString()
    )
  );
}
  // ===============================
  // Credential Helpers
  // ===============================

  // Predicate — does this device already have a stored credential?
  hasCredential(device) {
    return !!(
      device &&
      device.webauthn &&
      device.webauthn.credentialId &&
      device.webauthn.publicKey
    );
  }

  // Mongo(device.webauthn) → WebAuthn credential object.
  // The ONLY place that decodes the stored public key back into bytes.
  deserializeCredential(device) {
    const { webauthn } = device;

    return {
      id: webauthn.credentialId,
      publicKey: new Uint8Array(Buffer.from(webauthn.publicKey, 'base64')),
      counter: webauthn.counter,
      transports: webauthn.transports || [],
    };
  }

  // SimpleWebAuthn registrationInfo.credential → Mongo(device.webauthn) shape.
  // The ONLY place that encodes the raw public key bytes into storage.
  serializeCredential(credential, transports = []) {
    return {
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64'),
      counter: credential.counter,
      transports,
      version: this.credentialVersion,
      registeredAt: new Date(),
      lastUsedAt: new Date(),
    };
  }

  // Builds the allowCredentials entry used during authentication options.
  buildAllowCredential(device) {
    return {
      id: device.webauthn.credentialId,
      transports: device.webauthn.transports || [],
    };
  }

  // ===============================
  // Persistence Helpers
  // ===============================
  async saveCredential(device, credential, transports) {
    device.webauthn = this.serializeCredential(credential, transports);
    return device.save();
  }

  async updateCredentialCounter(device, counter) {
    device.webauthn.counter = counter;
    device.webauthn.lastUsedAt = new Date();
    device.markModified('webauthn');
    return device.save();
  }

  // ===============================
  // Registration
  // ===============================
  async generateRegistrationOptions(tenantId, device) {
    this.ensureConfigIsValid();
    this.ensureDeviceCanRegister(device);

    const options = await generateRegistrationOptions({
      rpName: this.rpName,
      rpID: this.rpID,
      userID: Buffer.from(device.deviceId),
      userName: device.deviceId,
      userDisplayName: device.deviceId,
      timeout: this.challengeTimeoutMs,
      attestationType: this.attestationType,
      authenticatorSelection: {
        residentKey: this.residentKeyRequirement,
        userVerification: this.userVerificationRequirement,
      },
      supportedAlgorithmIDs: this.supportedAlgorithmIDs,
    });

    await this.saveRegistrationChallenge(tenantId, device.deviceId, options.challenge);

    return options;
  }

  async verifyRegistration(tenantId, device, registrationResponse, origin) {
    this.ensureConfigIsValid();
    this.ensureDeviceCanRegister(device);

    const expectedOrigin = this.resolveExpectedOrigin(origin);

    const expectedChallenge = await this.getRegistrationChallenge(tenantId, device.deviceId);

    if (!expectedChallenge) {
      throw new Error('Registration challenge expired');
    }

    let verification;

    try {
      verification = await verifyRegistrationResponse({
        response: registrationResponse,
        expectedChallenge,
        expectedOrigin,
        expectedRPID: this.rpID,
        requireUserVerification: true,
      });
    } catch (error) {
      await this.clearRegistrationChallenge(tenantId, device.deviceId);
      throw error;
    }

    const { verified, registrationInfo } = verification;

    if (!verified || !registrationInfo) {
      await this.clearRegistrationChallenge(tenantId, device.deviceId);
      throw new Error('Registration verification failed');
    }

    const transports = registrationResponse.response?.transports || [];

    await this.saveCredential(device, registrationInfo.credential, transports);
    await this.clearRegistrationChallenge(tenantId, device.deviceId);

    return {
      verified: true,
    };
  }

  // ===============================
  // Authentication
  // ===============================
  async generateAuthenticationOptions(tenantId, device) {
    this.ensureConfigIsValid();
    this.ensureDeviceCanAuthenticate(device);

    const options = await generateAuthenticationOptions({
      rpID: this.rpID,
      timeout: this.challengeTimeoutMs,
      allowCredentials: [this.buildAllowCredential(device)],
      userVerification: this.userVerificationRequirement,
    });

    await this.saveAuthenticationChallenge(tenantId, device.deviceId, options.challenge);

    return options;
  }

  async verifyAuthentication(tenantId, device, authenticationResponse, origin) {
    this.ensureConfigIsValid();
    this.ensureDeviceCanAuthenticate(device);

    const expectedOrigin = this.resolveExpectedOrigin(origin);

    const expectedChallenge = await this.getAuthenticationChallenge(tenantId, device.deviceId);

    if (!expectedChallenge) {
      throw new Error('Authentication challenge expired');
    }

    const credential = this.deserializeCredential(device);

    let verification;

    try {
      verification = await verifyAuthenticationResponse({
        response: authenticationResponse,
        expectedChallenge,
        expectedOrigin,
        expectedRPID: this.rpID,
        credential,
        requireUserVerification: true,
      });
    } catch (error) {
      await this.clearAuthenticationChallenge(tenantId, device.deviceId);
      throw error;
    }

    const { verified, authenticationInfo } = verification;

    if (!verified) {
      await this.clearAuthenticationChallenge(tenantId, device.deviceId);
      throw new Error('Authentication verification failed');
    }

    await this.updateCredentialCounter(device, authenticationInfo.newCounter);
   await this.saveAuthenticationSession(
    tenantId,
    device.user,
    device.deviceId
);

await this.clearAuthenticationChallenge(
    tenantId,
    device.deviceId
);

return {
    verified: true
};
  }
}




module.exports = new WebAuthnService();