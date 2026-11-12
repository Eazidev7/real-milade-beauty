declare module "@paystack/inline-js" {
  export interface PaystackTransaction {
    reference: string;
    status?: string;
    message?: string;
  }

  export interface PaystackTransactionOptions {
    key: string;
    email: string;
    /** Amount in kobo (NGN x 100) */
    amount: number;
    currency?: string;
    reference?: string;
    firstname?: string;
    lastname?: string;
    phone?: string;
    metadata?: Record<string, unknown>;
    onSuccess?: (transaction: PaystackTransaction) => void;
    onCancel?: () => void;
    onLoad?: (response: unknown) => void;
    onError?: (error: unknown) => void;
  }

  export default class PaystackPop {
    newTransaction(options: PaystackTransactionOptions): void;
    resumeTransaction(accessCode: string): void;
    cancelTransaction(): void;
    isLoaded(): boolean;
    preloadTransaction(options: PaystackTransactionOptions): void;
  }
}
