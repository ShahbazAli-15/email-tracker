import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    apiKey: "AIzaSyDw0qnOFuqo4b7aStmvJK7Eg8LOwnNZ4nM",
    authDomain: "email-tracker-e8031.firebaseapp.com",
    projectId: "email-tracker-e8031",
    storageBucket: "email-tracker-e8031.firebasestorage.app",
    messagingSenderId: "1096757387484",
    appId: "1:1096757387484:web:6469fa91578ab8e1aad419"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);