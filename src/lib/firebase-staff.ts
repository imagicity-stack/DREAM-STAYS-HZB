"use client";
import { browserLocalPersistence, connectAuthEmulator, getAuth, setPersistence, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { clientApp, startAppCheck, usingEmulator } from "./firebase-client";

let a: Auth | undefined;
let d: Firestore | undefined;
let s: FirebaseStorage | undefined;

export function clientAuth(): Auth {
  if (!a) {
    void startAppCheck();
    a = getAuth(clientApp());
    if (usingEmulator) connectAuthEmulator(a, "http://127.0.0.1:9099", { disableWarnings: true });
    void setPersistence(a, browserLocalPersistence);
  }
  return a;
}
export function clientDb(): Firestore {
  if (!d) {
    d = getFirestore(clientApp());
    if (usingEmulator) connectFirestoreEmulator(d, "127.0.0.1", 8080);
  }
  return d;
}
export function clientStorage(): FirebaseStorage {
  if (!s) {
    s = getStorage(clientApp());
    if (usingEmulator) connectStorageEmulator(s, "127.0.0.1", 9199);
  }
  return s;
}
